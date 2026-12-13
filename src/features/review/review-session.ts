import { z } from '@/lib/zod';
import { syncProgress } from '@/app/shell-sync';
import type { NarDb } from '@/data/db';
import { cardSchema, type Card, type Exercise, type Lesson } from '@/data/schemas';
import { sessionActivity } from '@/engine/activity';
import { localDateKey } from '@/engine/dates';
import {
  isFirstAttempt,
  summarise,
  type Outcome,
  type SessionState,
} from '@/engine/lesson-session';
import { baseExerciseId } from '@/engine/retry-format';
import {
  forecastLoad,
  inferRating,
  reviewCard,
  type RatingValue,
  type Scheduler,
} from '@/engine/srs';
import type { ExerciseType } from '@/engine/taxonomy';
import { awardXp, EMPTY_XP_CONTEXT } from '@/engine/xp';
import { localTimeZone } from '@/lib/time-zone';
import { clearStored, logAttempt, type CompletionResult } from '../lesson/lesson-persistence';
import type { Attempt } from '../lesson/SessionRunner';
import { recordDayActivity } from '../today/day-activity';
import type { ReviewPlan } from './plan-review';

export const REVIEW_SESSION_ID = 'rv-session';
export const CHOICE_MS = 8_000;
export const TYPED_MS = 15_000;
const META_VERSION = 1;
const TYPED: readonly ExerciseType[] = [
  'translate-type',
  'cloze-type',
  'listen-type',
  'spell-scramble',
  'build-sentence',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const metaSchema = z.strictObject({
  version: z.literal(META_VERSION),
  lesson: z.custom<Lesson>((value) => isRecord(value) && Array.isArray(value.steps)),
  exercises: z.array(
    z.custom<Exercise>(
      (value) => isRecord(value) && typeof value.id === 'string' && typeof value.type === 'string',
    ),
  ),
  cardIds: z.record(z.string(), z.string()),
  counts: z.strictObject({
    today: z.number().int().nonnegative(),
    fresh: z.number().int().nonnegative(),
    deferred: z.number().int().nonnegative(),
    catchUp: z.boolean(),
  }),
  undo: z.record(z.string(), z.strictObject({ ts: z.string(), previous: cardSchema.nullable() })),
  scope: z.string().optional(),
});

export type ReviewMeta = z.infer<typeof metaSchema>;
export type ReviewCounts = ReviewMeta['counts'];
export type UndoEntry = ReviewMeta['undo'][string];

export function metaFromPlan(plan: ReviewPlan, scope?: string): ReviewMeta {
  return {
    version: META_VERSION,
    lesson: plan.lesson,
    exercises: plan.exercises,
    cardIds: Object.fromEntries(
      [...plan.cardByExercise].map(([exerciseId, card]) => [exerciseId, card.id]),
    ),
    counts: {
      today: plan.today,
      fresh: plan.fresh,
      deferred: plan.deferred,
      catchUp: plan.catchUp,
    },
    undo: {},
    ...(scope ? { scope } : {}),
  };
}

export function withUndo(meta: ReviewMeta, exerciseId: string, entry: UndoEntry): ReviewMeta {
  return { ...meta, undo: { ...meta.undo, [exerciseId]: entry } };
}

export function withoutUndo(meta: ReviewMeta, exerciseId: string): ReviewMeta {
  return {
    ...meta,
    undo: Object.fromEntries(Object.entries(meta.undo).filter(([id]) => id !== exerciseId)),
  };
}

export function parseMeta(value: unknown): ReviewMeta | null {
  const parsed = metaSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function ratingFor(card: Pick<Card, 'fsrs'>, outcome: Outcome): RatingValue {
  return inferRating({
    correct: outcome.correct && !outcome.skipped,
    typo: outcome.almost,
    hintsUsed: outcome.hints,
    ms: outcome.ms,
    expectedMs: TYPED.includes(outcome.type) ? TYPED_MS : CHOICE_MS,
    stabilityDays: card.fsrs.stability,
  });
}

export async function recordAttempt(input: {
  db: NarDb;
  scheduler: Scheduler;
  meta: ReviewMeta;
  attempt: Attempt;
  now: Date;
}): Promise<UndoEntry> {
  const { db, scheduler, meta, attempt, now } = input;
  const { outcome } = attempt;
  await logAttempt(db, { outcome, result: attempt.result, now });
  const cardId = attempt.first ? meta.cardIds[baseExerciseId(outcome.exerciseId)] : undefined;
  const card = cardId ? await db.cards.get(cardId) : undefined;
  if (!card) return { ts: now.toISOString(), previous: null };
  const reviewed = reviewCard(card, ratingFor(card, outcome), now, scheduler, {
    exerciseType: outcome.type,
    ms: Math.round(outcome.ms),
    hintsUsed: outcome.hints,
  });
  await db.transaction('rw', db.cards, db.reviewLogs, async () => {
    await db.cards.put(reviewed.card);
    await db.reviewLogs.add(reviewed.log);
  });
  return { ts: reviewed.log.ts, previous: card };
}

export async function undoAttempt(db: NarDb, entry: UndoEntry): Promise<void> {
  await db.transaction('rw', [db.cards, db.reviewLogs, db.attempts, db.errorNotebook], async () => {
    const previous = entry.previous;
    if (previous) {
      await db.cards.put(previous);
      await db.reviewLogs
        .where('cardId')
        .equals(previous.id)
        .and((row) => row.ts === entry.ts)
        .delete();
    }
    await db.attempts.where('ts').equals(entry.ts).delete();
    await db.errorNotebook.where('ts').equals(entry.ts).delete();
  });
}

export async function finishReview(input: {
  db: NarDb;
  state: SessionState;
  now: Date;
}): Promise<CompletionResult> {
  const { db, state, now } = input;
  const timeZone = localTimeZone();
  const date = localDateKey(now, timeZone);
  const firsts = state.history.filter((entry) => {
    const item = state.items.find((candidate) => candidate.key === entry.key);
    return item !== undefined && isFirstAttempt(item);
  });

  const rows = await db.xpLedger.where('date').equals(date).toArray();
  let earned = rows
    .filter((row) => row.source.startsWith('review:'))
    .reduce((sum, row) => sum + row.amount, 0);
  let gained = 0;
  for (const entry of firsts) {
    const award = awardXp(
      { kind: 'review', correct: entry.outcome.correct },
      { ...EMPTY_XP_CONTEXT, earnedToday: { review: earned } },
    );
    earned += award.amount;
    gained += award.amount;
  }
  const xp = Math.round(gained);
  if (xp > 0)
    await db.xpLedger.add({ date, ts: now.toISOString(), source: `review:${date}`, amount: xp });

  await recordDayActivity(db, { now, timeZone, activity: sessionActivity(state) });
  const forecast = forecastLoad(await db.cards.toArray(), now, timeZone, 7);
  await clearStored(db, REVIEW_SESSION_ID);
  await syncProgress(db, now);
  return { summary: summarise(state), xp, bossPassed: null, forecast };
}
