import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import type { Lesson } from '@/data/schemas';
import {
  applyEvent,
  currentItem,
  isFinished,
  startSession,
  type Outcome,
  type SessionState,
} from '@/engine/lesson-session';
import { goldenContext } from '@/test/golden';
import { buildDeps } from './lesson-data';
import { completeLesson } from './lesson-persistence';

const ctx = goldenContext();
const boss = ctx.unit.lessons.find((lesson) => lesson.kind === 'boss');
if (!boss) throw new Error('golden unit has no boss');
const now = new Date('2026-12-10T10:00:00Z');
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`persistence-${counter}`);
});

function outcome(exerciseId: string, type: Outcome['type'], correct: boolean): Outcome {
  return {
    exerciseId,
    type,
    correct,
    almost: false,
    skipped: false,
    score: correct ? 1 : 0,
    selfRated: false,
    hints: 0,
    peeks: 0,
    ms: 2000,
    tags: [],
    given: 'x',
  };
}

function played(lesson: Lesson, correct: boolean): SessionState {
  const deps = buildDeps(ctx, lesson);
  let state = startSession(deps);
  for (let guard = 0; guard < 400 && !isFinished(state); guard += 1) {
    const item = currentItem(state);
    if (!item) break;
    const event = item.exercise
      ? {
          kind: 'answer' as const,
          key: item.key,
          outcome: outcome(item.exercise.id, item.exercise.type, correct),
        }
      : { kind: 'teach' as const, key: item.key };
    state = applyEvent(state, event, deps);
  }
  return state;
}

describe('finishing the boss lesson', () => {
  it('records the boss score but does not finish a unit whose lessons were not played', async () => {
    await completeLesson({
      db: opened.db,
      ctx,
      lesson: boss,
      state: played(boss, true),
      events: [],
      now,
    });
    const progress = await opened.db.unitProgress.get(ctx.unit.id);
    expect(progress?.bossScore).toBe(1);
    expect(progress?.completedAt).toBeUndefined();
    expect(progress?.skipped).toBeUndefined();
  });

  it('completes the unit as skipped when the boss was taken as a skip test and passed', async () => {
    await completeLesson({
      db: opened.db,
      ctx,
      lesson: boss,
      state: played(boss, true),
      events: [],
      now,
      skip: true,
    });
    const progress = await opened.db.unitProgress.get(ctx.unit.id);
    expect(progress?.completedAt).toBe(now.toISOString());
    expect(progress?.skipped).toBe(true);
  });

  it('creates review cards for every word and phrase of a unit that was skipped', async () => {
    await completeLesson({
      db: opened.db,
      ctx,
      lesson: boss,
      state: played(boss, true),
      events: [],
      now,
      skip: true,
    });
    const taught = ctx.unit.lessons
      .flatMap((lesson) => lesson.steps)
      .flatMap((step) =>
        step.type === 'intro-word' || step.type === 'intro-chunk' ? [step.itemId] : [],
      );
    expect(taught.length).toBeGreaterThan(0);
    const cards = await opened.db.cards.toArray();
    for (const itemId of new Set(taught)) {
      expect(cards.some((card) => card.itemId === itemId)).toBe(true);
    }
  });

  it('creates no cards when the skip test is failed', async () => {
    await completeLesson({
      db: opened.db,
      ctx,
      lesson: boss,
      state: played(boss, false),
      events: [],
      now,
      skip: true,
    });
    expect(await opened.db.cards.count()).toBe(0);
  });

  it('does not complete the unit when the skip test is failed', async () => {
    await completeLesson({
      db: opened.db,
      ctx,
      lesson: boss,
      state: played(boss, false),
      events: [],
      now,
      skip: true,
    });
    const progress = await opened.db.unitProgress.get(ctx.unit.id);
    expect(progress?.completedAt).toBeUndefined();
    expect(progress?.skipped).toBeUndefined();
  });
});
