import { describe, expect, it } from 'vitest';
import type { Card, Chunk, CustomItem, Word } from '@/data/schemas';
import { createItemCards } from '@/engine/srs';
import { goldenContext } from '@/test/golden';
import {
  bandOf,
  buildEntries,
  filterEntries,
  NO_FILTERS,
  resolveItemId,
  sortEntries,
  STARRED_LIST,
  mineOf,
  type BankInput,
} from './word-bank';

const ctx = goldenContext();
const words: Word[] = [...ctx.words.values()];
const chunks: Chunk[] = [...ctx.chunks.values()];
const first = words[0] as Word;
const second = words[1] as Word;
const T0 = new Date('2026-12-01T10:00:00Z');
const T1 = new Date('2026-12-05T10:00:00Z');

function reviewed(card: Card, stability: number): Card {
  return { ...card, fsrs: { ...card.fsrs, state: 2, stability, reps: 3 } };
}

function input(overrides: Partial<BankInput> = {}): BankInput {
  return {
    words,
    chunks,
    customs: [],
    cards: [],
    listItems: [],
    ...overrides,
  };
}

describe('mastery band', () => {
  const cards = createItemCards(`${first.id}#1`, 'word', 'A0', T0);

  it('is new until a card has been reviewed', () => {
    expect(bandOf([])).toBe('new');
    expect(bandOf(cards)).toBe('new');
  });

  it('is solid only when every card is reviewed and stable', () => {
    const all = cards.map((card) => reviewed(card, 30));
    expect(bandOf(all)).toBe('solid');
    expect(bandOf([reviewed(cards[0] as Card, 30), ...cards.slice(1)])).toBe('learning');
    expect(bandOf(cards.map((card) => reviewed(card, 5)))).toBe('learning');
  });
});

describe('building the bank', () => {
  const firstCards = createItemCards(`${first.id}#1`, 'word', first.cefr, T0);
  const secondCards = createItemCards(`${second.id}#1`, 'word', second.cefr, T1);

  it('also keeps unmet items the learner starred or put in a list', () => {
    const third = words[2];
    if (!third) throw new Error('golden content needs three words');
    const entries = mineOf(
      buildEntries(
        input({
          cards: firstCards,
          listItems: [
            { listId: STARRED_LIST, itemId: `${second.id}#1` },
            { listId: 'ls-a', itemId: `${third.id}#1` },
          ],
        }),
      ),
    );
    expect(entries.map((entry) => entry.itemId).sort()).toEqual(
      [`${first.id}#1`, `${second.id}#1`, `${third.id}#1`].sort(),
    );
  });

  it('lists only items with cards in the personal scope', () => {
    const entries = mineOf(buildEntries(input({ cards: [...firstCards, ...secondCards] })));
    expect(entries.map((entry) => entry.itemId).sort()).toEqual(
      [`${first.id}#1`, `${second.id}#1`].sort(),
    );
  });

  it('lists every word and phrase in the dictionary scope', () => {
    const entries = buildEntries(input());
    const senses = words.reduce((total, word) => total + word.senses.length, 0);
    expect(entries.filter((entry) => entry.kind === 'word')).toHaveLength(senses);
    expect(entries.filter((entry) => entry.kind === 'chunk')).toHaveLength(chunks.length);
    expect(entries.every((entry) => entry.band === 'new' && entry.cards.length === 0)).toBe(true);
  });

  it('marks starred items, other list membership and leeches', () => {
    const leech = firstCards.map((card) => ({ ...card, leech: true }));
    const entries = buildEntries(
      input({
        cards: [...leech, ...secondCards],
        listItems: [
          { listId: STARRED_LIST, itemId: `${first.id}#1` },
          { listId: 'ls-a', itemId: `${first.id}#1` },
        ],
      }),
    );
    const entry = entries.find((candidate) => candidate.itemId === `${first.id}#1`);
    expect(entry).toMatchObject({ starred: true, listIds: ['ls-a'], difficult: true });
    const other = entries.find((candidate) => candidate.itemId === `${second.id}#1`);
    expect(other).toMatchObject({ starred: false, listIds: [], difficult: false });
  });

  it('turns custom items and mined sentences into entries of their own kind', () => {
    const customs: CustomItem[] = [
      { id: 'cu-ostrich', front: 'ostrich', back: 'dəvəquşu', createdAt: T0.toISOString() },
      {
        id: 'se-abc',
        front: 'It is a lovely day.',
        back: 'Gözəl gündür.',
        createdAt: T0.toISOString(),
      },
    ];
    const cards = [
      ...createItemCards('cu-ostrich', 'custom', 'A1', T0),
      ...createItemCards('se-abc', 'sentence', 'A1', T0),
    ];
    const entries = mineOf(buildEntries(input({ customs, cards })));
    expect(entries.map((entry) => entry.kind).sort()).toEqual(['custom', 'sentence']);
    expect(entries.find((entry) => entry.kind === 'custom')).toMatchObject({
      title: 'ostrich',
      meaning: 'dəvəquşu',
      level: 'A1',
    });
  });
});

describe('filtering and sorting', () => {
  const customs: CustomItem[] = [
    { id: 'cu-morning', front: 'morning', back: 'səhər', createdAt: T0.toISOString() },
    { id: 'cu-mourning', front: 'mourning', back: 'yas', createdAt: T0.toISOString() },
    { id: 'cu-gm', front: 'good morning', back: 'sabahın xeyir', createdAt: T0.toISOString() },
  ];
  const cards = customs.flatMap((item) => createItemCards(item.id, 'custom', 'A1', T0));
  const entries = buildEntries(input({ words: [], chunks: [], customs, cards }));

  it('matches Azerbaijani without diacritics', () => {
    const found = filterEntries(entries, { ...NO_FILTERS, query: 'seher' });
    expect(found.map((entry) => entry.title)).toEqual(['morning']);
  });

  it('puts exact and prefix matches before partial ones', () => {
    const found = filterEntries(entries, { ...NO_FILTERS, query: 'morning' });
    expect(found.map((entry) => entry.title)).toEqual(['morning', 'good morning']);
  });

  it('combines level, kind, band and list filters', () => {
    const marked = buildEntries(
      input({
        words: [],
        chunks: [],
        customs,
        cards,
        listItems: [{ listId: 'ls-a', itemId: 'cu-gm' }],
      }),
    );
    expect(filterEntries(marked, { ...NO_FILTERS, listId: 'ls-a' }).map((e) => e.itemId)).toEqual([
      'cu-gm',
    ]);
    expect(filterEntries(marked, { ...NO_FILTERS, kind: 'chunk' })).toEqual([]);
    expect(filterEntries(marked, { ...NO_FILTERS, band: 'new', level: 'A1' })).toHaveLength(3);
    expect(filterEntries(marked, { ...NO_FILTERS, flag: 'starred' })).toEqual([]);
  });

  it('shows the newest met items first in the personal scope and levels in order in the dictionary', () => {
    const recent = createItemCards('cu-later', 'custom', 'A1', T1);
    const mixed = buildEntries(
      input({
        words: [],
        chunks: [],
        customs: [
          ...customs,
          { id: 'cu-later', front: 'later', back: 'sonra', createdAt: T1.toISOString() },
        ],
        cards: [...cards, ...recent],
      }),
    );
    expect(sortEntries(mixed, 'mine')[0]?.itemId).toBe('cu-later');
    const all = sortEntries(buildEntries(input()), 'all');
    const levels = all.map((entry) => entry.level);
    expect([...levels].sort()).toEqual(levels);
  });
});

describe('resolving an item id from a link', () => {
  const known = new Set(['w-door#1', 'ch-hello']);

  it('keeps exact ids and adds the first sense to a bare word id', () => {
    expect(resolveItemId('w-door#1', known)).toBe('w-door#1');
    expect(resolveItemId('w-door', known)).toBe('w-door#1');
    expect(resolveItemId('ch-hello', known)).toBe('ch-hello');
    expect(resolveItemId('w-ghost', known)).toBe('w-ghost');
  });
});
