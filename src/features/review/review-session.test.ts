import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { loadStored, saveStored } from '../lesson/lesson-persistence';
import type { Outcome } from '@/engine/lesson-session';
import { replay, startSession, type SessionDeps } from '@/engine/lesson-session';
import { localDateKey } from '@/engine/dates';
import { localTimeZone } from '@/lib/time-zone';
import { REVIEW_XP_DAILY_CAP } from '@/engine/xp';
import {
  finishReview,
  parseMeta,
  ratingFor,
  recordAttempt,
  REVIEW_SESSION_ID,
  undoAttempt,
  withoutUndo,
  withUndo,
  type ReviewMeta,
} from './review-session';
import { choiceKey, dueWordCard, seedPlan, testScheduler } from './review-fixtures';

let opened: OpenedDatabase;
let counter = 0;
const now = new Date('2026-12-10T10:00:00Z');

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`review-session-${counter}`);
});

function outcome(exerciseId: string, overrides: Partial<Outcome> = {}): Outcome {
  return {
    exerciseId,
    type: 'mcq-meaning',
    correct: true,
    almost: false,
    skipped: false,
    score: 1,
    selfRated: false,
    hints: 0,
    peeks: 0,
    ms: 4000,
    tags: [],
    given: 'x',
    ...overrides,
  };
}

function depsOf(meta: ReviewMeta): SessionDeps {
  return {
    lesson: meta.lesson,
    bank: new Map(meta.exercises.map((exercise) => [exercise.id, exercise])),
    pool: { exercises: meta.exercises, sense: () => undefined, neighbours: () => [] },
  };
}

describe('inferring the rating', () => {
  const card = dueWordCard('w-colleague#1', now, 2);

  it('gives Again for a miss and for a skip', () => {
    expect(ratingFor(card, outcome('rv-a', { correct: false }))).toBe(1);
    expect(ratingFor(card, outcome('rv-a', { skipped: true }))).toBe(1);
  });

  it('gives Hard for a typo, a hint or a very slow answer, Good otherwise', () => {
    expect(ratingFor(card, outcome('rv-a', { almost: true }))).toBe(2);
    expect(ratingFor(card, outcome('rv-a', { hints: 1 }))).toBe(2);
    expect(ratingFor(card, outcome('rv-a', { ms: 20_000 }))).toBe(2);
    expect(ratingFor(card, outcome('rv-a'))).toBe(3);
  });

  it('expects typed answers to take longer than a choice', () => {
    expect(ratingFor(card, outcome('rv-a', { type: 'translate-type', ms: 20_000 }))).toBe(3);
    expect(ratingFor(card, outcome('rv-a', { type: 'translate-type', ms: 40_000 }))).toBe(2);
  });

  it('gives Easy only for a fast answer on a card that is already stable', () => {
    const stable = { ...card, fsrs: { ...card.fsrs, stability: 30 } };
    expect(ratingFor(stable, outcome('rv-a', { ms: 2000 }))).toBe(4);
    expect(ratingFor(card, outcome('rv-a', { ms: 2000 }))).toBe(3);
  });
});

describe('recording and undoing an attempt', () => {
  it('rates the card and logs the review on a first attempt', async () => {
    const { cards, meta, plan } = seedPlan(now, 3);
    await opened.db.cards.bulkPut(cards);
    const exercise = plan.exercises[0];
    if (!exercise) throw new Error('no exercise');
    const cardId = meta.cardIds[exercise.id] ?? '';
    const before = await opened.db.cards.get(cardId);
    const entry = await recordAttempt({
      db: opened.db,
      scheduler: testScheduler,
      meta,
      attempt: { outcome: outcome(exercise.id), result: null, first: true },
      now,
    });
    const after = await opened.db.cards.get(cardId);
    expect(entry.previous).toEqual(before);
    expect(after?.fsrs.reps).toBe((before?.fsrs.reps ?? 0) + 1);
    expect(new Date(after?.due ?? 0).getTime()).toBeGreaterThan(now.getTime());
    expect(await opened.db.reviewLogs.count()).toBe(1);
    expect(await opened.db.attempts.count()).toBe(1);
  });

  it('logs a retry but never rates the card again', async () => {
    const { cards, meta, plan } = seedPlan(now, 3);
    await opened.db.cards.bulkPut(cards);
    const exercise = plan.exercises[0];
    if (!exercise) throw new Error('no exercise');
    const entry = await recordAttempt({
      db: opened.db,
      scheduler: testScheduler,
      meta,
      attempt: { outcome: outcome(`${exercise.id}~r1`), result: null, first: false },
      now,
    });
    expect(entry.previous).toBeNull();
    expect(await opened.db.reviewLogs.count()).toBe(0);
    expect(await opened.db.attempts.count()).toBe(1);
  });

  it('puts the card, the review log, the attempt and the error rows back exactly', async () => {
    const { cards, meta, plan } = seedPlan(now, 3);
    await opened.db.cards.bulkPut(cards);
    const exercise = plan.exercises[0];
    if (!exercise) throw new Error('no exercise');
    const cardId = meta.cardIds[exercise.id] ?? '';
    const before = await opened.db.cards.get(cardId);
    const entry = await recordAttempt({
      db: opened.db,
      scheduler: testScheduler,
      meta,
      attempt: {
        outcome: outcome(exercise.id, { correct: false, tags: ['vocabulary'] }),
        result: null,
        first: true,
      },
      now,
    });
    expect(await opened.db.errorNotebook.count()).toBe(1);
    expect((await opened.db.cards.get(cardId))?.fsrs.lapses).toBe(1);
    await undoAttempt(opened.db, entry);
    expect(await opened.db.cards.get(cardId)).toEqual(before);
    expect(await opened.db.reviewLogs.count()).toBe(0);
    expect(await opened.db.attempts.count()).toBe(0);
    expect(await opened.db.errorNotebook.count()).toBe(0);
  });

  it('keeps one undo entry per exercise and drops it when used', () => {
    const { meta } = seedPlan(now, 2);
    const entry = { ts: now.toISOString(), previous: null };
    const added = withUndo(meta, 'rv-a', entry);
    expect(added.undo['rv-a']).toEqual(entry);
    expect(meta.undo['rv-a']).toBeUndefined();
    expect(withoutUndo(added, 'rv-a').undo).toEqual({});
  });
});

describe('the stored plan', () => {
  it('survives a round trip through the database and rejects anything else', async () => {
    const { meta } = seedPlan(now, 3);
    await saveStored(opened.db, REVIEW_SESSION_ID, null, [], now.toISOString(), 0, now, meta);
    const stored = await loadStored(opened.db, REVIEW_SESSION_ID);
    expect(parseMeta(stored?.meta)).toEqual(meta);
    expect(parseMeta(undefined)).toBeNull();
    expect(parseMeta({ ...meta, version: 99 })).toBeNull();
    expect(parseMeta({ ...meta, exercises: [{ id: 1 }] })).toBeNull();
    expect(parseMeta({ ...meta, undo: { x: { ts: 'a', previous: { id: 'bad' } } } })).toBeNull();
  });
});

describe('finishing a review', () => {
  async function finished(count: number, correct: boolean) {
    const { meta, cards } = seedPlan(now, count);
    await opened.db.cards.bulkPut(cards);
    const deps = depsOf(meta);
    let state = startSession(deps);
    const events = state.items.map((item) =>
      item.exercise
        ? {
            kind: 'answer' as const,
            key: item.key,
            outcome: outcome(item.exercise.id, { correct }),
          }
        : { kind: 'teach' as const, key: item.key },
    );
    const replayed = replay(deps, events);
    if (!replayed) throw new Error('replay failed');
    state = replayed;
    return state;
  }

  it('awards review XP once, records the day, forecasts a week and clears the saved plan', async () => {
    const state = await finished(3, true);
    await saveStored(opened.db, REVIEW_SESSION_ID, null, [], now.toISOString(), 0, now);
    const result = await finishReview({ db: opened.db, state, now });
    expect(result.xp).toBe(3);
    expect(result.bossPassed).toBeNull();
    expect(result.forecast).toHaveLength(7);
    const date = localDateKey(now, localTimeZone());
    const rows = await opened.db.xpLedger.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ source: `review:${date}`, amount: 3 });
    expect(await opened.db.lessonState.count()).toBe(0);
    expect((await opened.db.activity.get(date))?.minutes ?? 0).toBeGreaterThan(0);
    expect(await opened.db.streak.get('me')).toBeDefined();
  });

  it('gives half a point for a miss', async () => {
    const state = await finished(2, false);
    const result = await finishReview({ db: opened.db, state, now });
    expect(result.xp).toBe(1);
  });

  it('stops paying XP once the day has reached the review cap', async () => {
    const date = localDateKey(now, localTimeZone());
    await opened.db.xpLedger.add({
      date,
      ts: now.toISOString(),
      source: `review:${date}`,
      amount: REVIEW_XP_DAILY_CAP - 1,
    });
    const state = await finished(3, true);
    const result = await finishReview({ db: opened.db, state, now });
    expect(result.xp).toBe(1);
  });
});

describe('choosing answers in the fixtures', () => {
  it('knows the right and a wrong key for a choice exercise', () => {
    const { plan } = seedPlan(now, 3);
    const exercise = plan.exercises[0];
    if (!exercise) throw new Error('no exercise');
    expect(choiceKey(exercise, true)).not.toBe(choiceKey(exercise, false));
  });
});
