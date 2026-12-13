import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { stubContent } from '@/test/content-stub';
import { goldenContext } from '@/test/golden';
import { STARRED_LIST } from './word-bank';
import {
  addItemCards,
  createCustom,
  createList,
  deleteCustom,
  deleteList,
  findDuplicate,
  listItemIds,
  loadBank,
  loadHistory,
  loadNote,
  mineSentence,
  renameList,
  saveNote,
  setMembership,
  toggleStar,
} from './words-data';

let opened: OpenedDatabase;
let counter = 0;
const now = new Date('2026-12-10T10:00:00Z');
const loader = stubContent();
const word = [...goldenContext().words.values()][0];
if (!word) throw new Error('golden content has no words');
const itemId = `${word.id}#1`;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`words-data-${counter}`);
});

describe('loading the bank', () => {
  it('lists the dictionary and keeps the personal part empty on a fresh device', async () => {
    const bank = await loadBank(opened.db, loader);
    expect(bank.entries.length).toBeGreaterThan(0);
    expect(bank.entries.every((entry) => entry.cards.length === 0)).toBe(true);
    expect(bank.words.has(word.id)).toBe(true);
    expect(bank.lists).toEqual([]);
  });

  it('shows added cards, stars and list membership on the entry', async () => {
    await addItemCards(opened.db, itemId, 'word', 'A0', now);
    await toggleStar(opened.db, itemId, true, now);
    const list = await createList(opened.db, 'Müsahibə sözləri', now);
    if (!list) throw new Error('list was not created');
    await setMembership(opened.db, list.id, itemId, true, now);
    const entry = (await loadBank(opened.db, loader)).entries.find((e) => e.itemId === itemId);
    expect(entry).toMatchObject({ starred: true, listIds: [list.id] });
    expect(entry?.cards.length).toBeGreaterThan(0);
  });
});

describe('adding cards', () => {
  it('never resets a card that already exists', async () => {
    expect(await addItemCards(opened.db, itemId, 'word', 'A0', now)).toBeGreaterThan(0);
    const [card] = await opened.db.cards.where('itemId').equals(itemId).toArray();
    if (!card) throw new Error('no card');
    await opened.db.cards.put({
      ...card,
      fsrs: { ...card.fsrs, state: 2, stability: 12, reps: 3 },
    });
    expect(await addItemCards(opened.db, itemId, 'word', 'A0', now)).toBe(0);
    expect((await opened.db.cards.get(card.id))?.fsrs.stability).toBe(12);
  });
});

describe('custom cards and mined sentences', () => {
  it('creates the item and its cards, with kebab ids that pass the schema', async () => {
    const item = await createCustom(
      opened.db,
      { kind: 'custom', front: ' ostrich ', back: 'dəvəquşu', example: 'An ostrich runs fast.' },
      'A1',
      now,
    );
    expect(item).toMatchObject({ front: 'ostrich', back: 'dəvəquşu' });
    expect(item.id).toMatch(/^cu-[a-z0-9]+$/);
    const cards = await opened.db.cards.where('itemId').equals(item.id).toArray();
    expect(cards.map((card) => card.cardKind).sort()).toEqual(['recall', 'recognition']);
    expect(cards.every((card) => card.itemKind === 'custom')).toBe(true);
  });

  it('mines a sentence once and recognises the same sentence again', async () => {
    const pair = { en: 'It is a lovely day.', az: 'Gözəl gündür.' };
    expect(await mineSentence(opened.db, pair, 'A1', now)).toBe('added');
    expect(await mineSentence(opened.db, { ...pair, en: 'it is a lovely day' }, 'A1', now)).toBe(
      'exists',
    );
    const [item] = await opened.db.customItems.toArray();
    expect(item?.id.startsWith('se-')).toBe(true);
    const cards = await opened.db.cards
      .where('itemId')
      .equals(item?.id ?? '')
      .toArray();
    expect(cards.map((card) => card.cardKind).sort()).toEqual(['build', 'cloze']);
  });

  it('finds duplicates only within the same kind', async () => {
    const item = await createCustom(
      opened.db,
      { kind: 'custom', front: 'Ostrich', back: 'dəvəquşu' },
      'A1',
      now,
    );
    const all = await opened.db.customItems.toArray();
    expect(findDuplicate(all, 'custom', ' ostrich! ')?.id).toBe(item.id);
    expect(findDuplicate(all, 'sentence', 'ostrich')).toBeUndefined();
  });

  it('deletes the item together with its cards, memberships and note', async () => {
    const item = await createCustom(
      opened.db,
      { kind: 'custom', front: 'ostrich', back: 'dəvəquşu' },
      'A1',
      now,
    );
    await toggleStar(opened.db, item.id, true, now);
    await saveNote(opened.db, item.id, 'quş', now);
    await deleteCustom(opened.db, item.id);
    expect(await opened.db.customItems.count()).toBe(0);
    expect(await opened.db.cards.count()).toBe(0);
    expect(await opened.db.listItems.count()).toBe(0);
    expect(await loadNote(opened.db, item.id)).toBe('');
  });
});

describe('lists', () => {
  it('rejects empty and duplicate names without regard to case or diacritics', async () => {
    expect(await createList(opened.db, '   ', now)).toBeNull();
    const first = await createList(opened.db, 'Səyahət', now);
    expect(first?.name).toBe('Səyahət');
    expect(await createList(opened.db, 'seyahet', now)).toBeNull();
  });

  it('renames, fills and deletes a list without touching the cards', async () => {
    await addItemCards(opened.db, itemId, 'word', 'A0', now);
    const list = await createList(opened.db, 'İş', now);
    if (!list) throw new Error('no list');
    expect(await renameList(opened.db, list.id, 'İş sözləri')).toBe(true);
    expect((await opened.db.lists.get(list.id))?.name).toBe('İş sözləri');
    await setMembership(opened.db, list.id, itemId, true, now);
    expect(await listItemIds(opened.db, list.id)).toEqual([itemId]);
    await setMembership(opened.db, list.id, itemId, false, now);
    expect(await listItemIds(opened.db, list.id)).toEqual([]);
    await setMembership(opened.db, list.id, itemId, true, now);
    await deleteList(opened.db, list.id);
    expect(await opened.db.lists.count()).toBe(0);
    expect(await opened.db.listItems.count()).toBe(0);
    expect(await opened.db.cards.count()).toBeGreaterThan(0);
  });

  it('keeps the star out of the list of lists', async () => {
    await toggleStar(opened.db, itemId, true, now);
    expect((await loadBank(opened.db, loader)).lists).toEqual([]);
    expect(await listItemIds(opened.db, STARRED_LIST)).toEqual([itemId]);
    await toggleStar(opened.db, itemId, false, now);
    expect(await listItemIds(opened.db, STARRED_LIST)).toEqual([]);
  });
});

describe('notes and history', () => {
  it('saves, updates and clears a personal note', async () => {
    await saveNote(opened.db, itemId, ' mənim nümunəm ', now);
    expect(await loadNote(opened.db, itemId)).toBe('mənim nümunəm');
    await saveNote(opened.db, itemId, 'yeni qeyd', now);
    expect(await loadNote(opened.db, itemId)).toBe('yeni qeyd');
    expect(await opened.db.notes.count()).toBe(1);
    await saveNote(opened.db, itemId, '  ', now);
    expect(await opened.db.notes.count()).toBe(0);
  });

  it('returns the latest reviews of the given cards first', async () => {
    const log = (ts: string, cardId: string) => ({
      cardId,
      ts,
      rating: 3 as const,
      exerciseType: 'mcq-meaning' as const,
      ms: 1000,
      hintsUsed: 0,
      fsrsLog: null,
    });
    await opened.db.reviewLogs.bulkAdd([
      log('2026-12-01T10:00:00.000Z', 'a'),
      log('2026-12-03T10:00:00.000Z', 'b'),
      log('2026-12-02T10:00:00.000Z', 'a'),
      log('2026-12-04T10:00:00.000Z', 'zzz'),
    ]);
    const rows = await loadHistory(opened.db, ['a', 'b'], 2);
    expect(rows.map((row) => row.ts)).toEqual([
      '2026-12-03T10:00:00.000Z',
      '2026-12-02T10:00:00.000Z',
    ]);
    expect(await loadHistory(opened.db, [])).toEqual([]);
  });
});
