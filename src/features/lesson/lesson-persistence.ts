import { syncProgress } from '@/app/shell-sync';
import type { NarDb } from '@/data/db';
import type { UnitContext } from '@/data/content-loader';
import type { Attempt, Card, Lesson } from '@/data/schemas';
import type { CheckResult } from '@/engine/answer-check';
import { sessionActivity } from '@/engine/activity';
import { localDateKey } from '@/engine/dates';
import { ratingsByTarget } from '@/engine/lesson-cards';
import {
  summarise,
  type Outcome,
  type SessionEvent,
  type SessionState,
  type SessionSummary,
} from '@/engine/lesson-session';
import { baseExerciseId } from '@/engine/retry-format';
import { createItemCards, createScheduler, reviewCard, type RatingValue } from '@/engine/srs';
import { awardXp, type XpContext } from '@/engine/xp';
import { localTimeZone } from '@/lib/time-zone';
import { recordDayActivity } from '../today/day-activity';

export const BOSS_PASS = 0.8;
const DAY_MS = 86_400_000;

export interface StoredLesson {
  events: SessionEvent[];
  startedAt: string;
  meta?: unknown;
}

interface StoredRow {
  stepIndex: number;
  event: SessionEvent;
}

function isStoredRow(value: unknown): value is StoredRow {
  return typeof value === 'object' && value !== null && 'event' in value && 'stepIndex' in value;
}

function metaOf(rows: readonly unknown[]): unknown {
  for (const row of rows) {
    if (typeof row === 'object' && row !== null && 'meta' in row) return row.meta;
  }
  return undefined;
}

export async function loadStored(db: NarDb, lessonId: string): Promise<StoredLesson | null> {
  const row = await db.lessonState.get(lessonId);
  if (!row) return null;
  const meta = metaOf(row.results);
  return {
    startedAt: row.startedAt,
    events: row.results.flatMap((entry) => (isStoredRow(entry) ? [entry.event] : [])),
    ...(meta !== undefined ? { meta } : {}),
  };
}

export async function saveStored(
  db: NarDb,
  lessonId: string,
  unitId: string | null,
  events: readonly SessionEvent[],
  startedAt: string,
  index: number,
  now: Date,
  meta?: unknown,
): Promise<void> {
  await db.lessonState.put({
    lessonId,
    ...(unitId ? { unitId } : {}),
    stepIndex: index,
    results: [
      ...(meta !== undefined ? [{ stepIndex: 0, meta }] : []),
      ...events.map((event, stepIndex) => ({ stepIndex, event })),
    ],
    startedAt,
    updatedAt: now.toISOString(),
  });
}

export async function clearStored(db: NarDb, lessonId: string): Promise<void> {
  await db.lessonState.delete(lessonId);
}

export async function logAttempt(
  db: NarDb,
  input: { unitId?: string; outcome: Outcome; result: CheckResult | null; now: Date },
): Promise<void> {
  const { outcome, result, unitId, now } = input;
  const attempt: Attempt = {
    exerciseId: baseExerciseId(outcome.exerciseId),
    ...(unitId ? { unitId } : {}),
    type: outcome.type,
    ts: now.toISOString(),
    correct: outcome.correct,
    partial: outcome.score,
    given: outcome.given,
    errorTags: outcome.tags,
    ms: Math.round(outcome.ms),
    hintsUsed: outcome.hints,
    translationPeeks: outcome.peeks,
  };
  await db.attempts.add(attempt);
  if (!outcome.correct && !outcome.selfRated) {
    const tags = outcome.tags.length > 0 ? outcome.tags : (['other'] as const);
    await db.errorNotebook.bulkAdd(
      tags.map((tag) => ({
        tag,
        ts: now.toISOString(),
        exerciseId: baseExerciseId(outcome.exerciseId),
        given: outcome.given,
        ...(result?.expected ? { expected: result.expected } : {}),
        resolved: 0 as const,
      })),
    );
  }
}

export interface CompletionResult {
  summary: SessionSummary;
  xp: number;
  bossPassed: boolean | null;
  forecast?: { date: string; due: number }[];
  detail?: unknown;
}

async function xpContext(db: NarDb, now: Date): Promise<XpContext> {
  const since = now.getTime() - DAY_MS;
  const rows = await db.xpLedger.where('source').startsWith('lesson:').toArray();
  return {
    earnedToday: {},
    lessonsDoneLast24h: rows
      .filter((row) => new Date(row.ts).getTime() >= since)
      .map((row) => row.source.slice('lesson:'.length)),
    gameRoundsToday: {},
  };
}

async function updateCards(
  db: NarDb,
  ctx: UnitContext,
  state: SessionState,
  events: readonly SessionEvent[],
  now: Date,
): Promise<void> {
  const ratings = ratingsByTarget(state);
  const known = new Set(
    events.flatMap((event) => {
      if (event.kind !== 'teach' || !event.known) return [];
      const step = state.items.find((item) => item.key === event.key)?.step;
      return step && (step.type === 'intro-word' || step.type === 'intro-chunk')
        ? [step.itemId]
        : [];
    }),
  );
  const scheduler = createScheduler();
  const typeFor = new Map<string, Outcome['type']>();
  for (const entry of state.history) {
    for (const target of state.items.find((item) => item.key === entry.key)?.exercise?.targets ??
      []) {
      if (!typeFor.has(target)) typeFor.set(target, entry.outcome.type);
    }
  }
  const cards: Card[] = [];
  for (const item of state.items) {
    if (item.step.type !== 'intro-word' && item.step.type !== 'intro-chunk') continue;
    const itemId = item.step.itemId;
    if ((await db.cards.where('itemId').equals(itemId).count()) > 0) continue;
    const kind = item.step.type === 'intro-word' ? 'word' : 'chunk';
    const created = createItemCards(itemId, kind, ctx.unit.level, now);
    const primaryKind = kind === 'word' ? 'recognition' : 'recall';
    const rating: RatingValue | null = known.has(itemId) ? 4 : (ratings.get(itemId) ?? null);
    for (const card of created) {
      if (card.cardKind !== primaryKind || rating === null) {
        cards.push(card);
        continue;
      }
      const reviewed = reviewCard(card, rating, now, scheduler, {
        exerciseType: typeFor.get(itemId) ?? 'mcq-meaning',
        ms: 0,
        hintsUsed: 0,
      });
      cards.push(reviewed.card);
      await db.reviewLogs.add(reviewed.log);
    }
  }
  if (cards.length > 0) await db.cards.bulkPut(cards);
}

async function createSkippedCards(db: NarDb, ctx: UnitContext, now: Date): Promise<void> {
  const scheduler = createScheduler();
  const cards: Card[] = [];
  for (const lesson of ctx.unit.lessons) {
    for (const step of lesson.steps) {
      if (step.type !== 'intro-word' && step.type !== 'intro-chunk') continue;
      if ((await db.cards.where('itemId').equals(step.itemId).count()) > 0) continue;
      const kind = step.type === 'intro-word' ? 'word' : 'chunk';
      const primaryKind = kind === 'word' ? 'recognition' : 'recall';
      for (const card of createItemCards(step.itemId, kind, ctx.unit.level, now)) {
        if (card.cardKind !== primaryKind) {
          cards.push(card);
          continue;
        }
        const reviewed = reviewCard(card, 4, now, scheduler, {
          exerciseType: 'mcq-meaning',
          ms: 0,
          hintsUsed: 0,
        });
        cards.push(reviewed.card);
        await db.reviewLogs.add(reviewed.log);
      }
    }
  }
  if (cards.length > 0) await db.cards.bulkPut(cards);
}

export async function completeLesson(input: {
  db: NarDb;
  ctx: UnitContext;
  lesson: Lesson;
  state: SessionState;
  events: readonly SessionEvent[];
  now: Date;
  skip?: boolean;
}): Promise<CompletionResult> {
  const { db, ctx, lesson, state, events, now } = input;
  const summary = summarise(state);
  const stamp = now.toISOString();
  const date = localDateKey(now, localTimeZone());
  const context = await xpContext(db, now);

  const teaching = state.items.filter((item) => item.exercise === undefined).length;
  const stepXp = [
    ...Array.from({ length: teaching }, () =>
      awardXp({ kind: 'step', teaching: true, lessonId: lesson.id }, context),
    ),
    ...state.history.map(() =>
      awardXp({ kind: 'step', teaching: false, lessonId: lesson.id }, context),
    ),
  ].reduce((sum, award) => sum + award.amount, 0);
  const lessonXp = awardXp(
    { kind: 'lesson', lessonId: lesson.id, accuracy: summary.accuracy },
    context,
  ).amount;

  const progress = (await db.unitProgress.get(ctx.unit.id)) ?? {
    unitId: ctx.unit.id,
    lessonsDone: [],
    unlocked: true,
    startedAt: stamp,
  };
  const isBoss = lesson.kind === 'boss';
  const bossPassed = isBoss ? summary.accuracy >= BOSS_PASS : null;
  const bossXp =
    isBoss && bossPassed
      ? awardXp({ kind: 'boss', firstTry: progress.bossScore === undefined }, context).amount
      : 0;

  const rows = [
    { source: `step:${lesson.id}`, amount: Math.round(stepXp) },
    { source: `lesson:${lesson.id}`, amount: Math.round(lessonXp) },
    { source: `boss:${lesson.id}`, amount: Math.round(bossXp) },
  ].filter((row) => row.amount > 0);
  if (rows.length > 0) {
    await db.xpLedger.bulkAdd(rows.map((row) => ({ date, ts: stamp, ...row })));
  }

  const lessonsDone = progress.lessonsDone.includes(lesson.id)
    ? progress.lessonsDone
    : [...progress.lessonsDone, lesson.id];
  const bossScore = isBoss
    ? Math.max(progress.bossScore ?? 0, summary.accuracy)
    : progress.bossScore;
  const finished = lessonsDone.length >= ctx.unit.lessons.length && (bossScore ?? 0) >= BOSS_PASS;
  const skippedByTest = input.skip === true && isBoss && bossPassed === true;
  await db.unitProgress.put({
    ...progress,
    lessonsDone,
    unlocked: true,
    ...(bossScore !== undefined ? { bossScore } : {}),
    ...((finished || skippedByTest) && !progress.completedAt ? { completedAt: stamp } : {}),
    ...(skippedByTest && !finished ? { skipped: true } : {}),
  });

  await updateCards(db, ctx, state, events, now);
  if (skippedByTest && !finished) await createSkippedCards(db, ctx, now);
  await recordDayActivity(db, { now, timeZone: localTimeZone(), activity: sessionActivity(state) });
  await clearStored(db, lesson.id);
  await syncProgress(db, now);
  return { summary, xp: Math.round(stepXp + lessonXp + bossXp), bossPassed };
}

export function sessionXp(state: SessionState): number {
  const teaching = state.items.filter(
    (item, index) => item.exercise === undefined && index < state.index,
  ).length;
  return teaching + state.history.length * 2;
}
