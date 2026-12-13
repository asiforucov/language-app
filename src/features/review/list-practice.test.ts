import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { createItemCards } from '@/engine/srs';
import { goldenContext } from '@/test/golden';
import { listPracticeCards, listScope } from './list-practice';
import { buildReviewData } from './review-data';
import { forPractice } from './plan-review';

const ctx = goldenContext();
const words = [...ctx.words.values()];
const data = buildReviewData(words, [...ctx.chunks.values()], [], []);
const now = new Date('2026-12-10T10:00:00Z');
const first = words[0];
const second = words[1];
if (!first || !second) throw new Error('golden content needs two words');

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`list-practice-${counter}`);
});

describe('practising a list', () => {
  it('brings the items of a list into the cards and returns them all as due', async () => {
    const reviewedId = `${first.id}#1`;
    const later = new Date('2026-12-20T10:00:00Z').toISOString();
    const reviewed = createItemCards(reviewedId, 'word', first.cefr, now).map((card) => ({
      ...card,
      due: later,
      fsrs: { ...card.fsrs, state: 2, stability: 9, due: later },
    }));
    await opened.db.cards.bulkAdd(reviewed);
    const unmetId = `${second.id}#1`;
    await opened.db.listItems.bulkAdd([
      { listId: 'ls-a', itemId: reviewedId, addedAt: now.toISOString() },
      { listId: 'ls-a', itemId: unmetId, addedAt: now.toISOString() },
      { listId: 'ls-other', itemId: 'cu-elsewhere', addedAt: now.toISOString() },
    ]);

    const cards = await listPracticeCards(opened.db, 'ls-a', data.sources, now);

    expect(new Set(cards.map((card) => card.itemId))).toEqual(new Set([reviewedId, unmetId]));
    const practiced = cards.filter((card) => card.itemId === reviewedId);
    expect(practiced.every((card) => card.due === now.toISOString())).toBe(true);
    expect((await opened.db.cards.where('itemId').equals(reviewedId).first())?.due).toBe(later);
    expect(await opened.db.cards.where('itemId').equals(unmetId).count()).toBeGreaterThan(0);
  });

  it('returns nothing for an empty list and names its scope', async () => {
    expect(await listPracticeCards(opened.db, 'ls-none', data.sources, now)).toEqual([]);
    expect(listScope('ls-a')).toBe('list:ls-a');
  });
});

describe('forPractice', () => {
  it('moves only reviewed, unsuspended cards that are not due yet', () => {
    const [fresh, reviewed] = createItemCards(`${first.id}#1`, 'word', first.cefr, now);
    if (!fresh || !reviewed) throw new Error('cards missing');
    const future = new Date('2026-12-20T10:00:00Z').toISOString();
    const waiting = { ...reviewed, due: future, fsrs: { ...reviewed.fsrs, state: 2 } };
    const parked = { ...waiting, suspended: 1 as const };
    const [a, b, c] = forPractice([fresh, waiting, parked], now);
    expect(a).toEqual(fresh);
    expect(b?.due).toBe(now.toISOString());
    expect(c?.due).toBe(future);
  });
});
