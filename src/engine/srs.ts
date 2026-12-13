import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card as FsrsCard,
  type FSRS,
} from 'ts-fsrs';
import type { Card, FsrsState, ReviewLogRow } from '@/data/schemas';
import { addDays, localDateKey, type DateKey } from './dates';
import type { ExerciseType } from './taxonomy';

export type RatingValue = 1 | 2 | 3 | 4;
export type CardKind = Card['cardKind'];
export type ItemKind = Card['itemKind'];

export interface SrsConfig {
  desiredRetention: number;
  maxIntervalDays: number;
  fuzz: boolean;
}

export const DEFAULT_SRS: SrsConfig = { desiredRetention: 0.9, maxIntervalDays: 365, fuzz: true };

const STATE_NEW = 0;
const STATE_LEARNING = 1;

export const LEECH_LAPSES = 6;
export const BACKLOG_FACTOR = 1.5;
export const CATCH_UP_DAYS = 5;

export interface Scheduler {
  config: SrsConfig;
  engine: FSRS;
}

export function createScheduler(config: Partial<SrsConfig> = {}): Scheduler {
  const merged = { ...DEFAULT_SRS, ...config };
  return {
    config: merged,
    engine: fsrs(
      generatorParameters({
        request_retention: merged.desiredRetention,
        maximum_interval: merged.maxIntervalDays,
        enable_fuzz: merged.fuzz,
      }),
    ),
  };
}

export function cardId(itemId: string, cardKind: CardKind): string {
  return `${itemId}::${cardKind}`;
}

const KINDS: Record<ItemKind, readonly CardKind[]> = {
  word: ['recognition', 'recall', 'listening', 'spelling'],
  chunk: ['recall', 'cloze'],
  grammar: ['transform'],
  sound: ['perception'],
  sentence: ['build', 'cloze'],
  custom: ['recognition', 'recall'],
};

export function cardKindsFor(itemKind: ItemKind): readonly CardKind[] {
  return KINDS[itemKind];
}

function toIso(date: Date): string {
  return date.toISOString();
}

function fromState(state: FsrsState): FsrsCard {
  return {
    due: new Date(state.due),
    stability: state.stability,
    difficulty: state.difficulty,
    elapsed_days: state.elapsed_days ?? 0,
    scheduled_days: state.scheduled_days ?? 0,
    learning_steps: state.learning_steps ?? 0,
    reps: state.reps,
    lapses: state.lapses,
    state: state.state,
    ...(state.last_review ? { last_review: new Date(state.last_review) } : {}),
  };
}

function toState(card: FsrsCard): FsrsState {
  return {
    due: toIso(card.due),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    ...(card.last_review ? { last_review: toIso(card.last_review) } : {}),
  };
}

function clampInterval(state: FsrsState, now: Date, maxDays: number): FsrsState {
  if ((state.scheduled_days ?? 0) <= maxDays) return state;
  return {
    ...state,
    scheduled_days: maxDays,
    due: toIso(new Date(now.getTime() + maxDays * 86_400_000)),
  };
}

export function newCard(
  input: { itemId: string; itemKind: ItemKind; cardKind: CardKind; level: Card['level'] },
  now: Date,
): Card {
  const empty = createEmptyCard(now);
  const state = toState(empty);
  return {
    id: cardId(input.itemId, input.cardKind),
    itemId: input.itemId,
    itemKind: input.itemKind,
    cardKind: input.cardKind,
    level: input.level,
    due: state.due,
    state: state.state,
    suspended: 0,
    leech: false,
    createdAt: toIso(now),
    fsrs: state,
  };
}

export function createItemCards(
  itemId: string,
  itemKind: ItemKind,
  level: Card['level'],
  now: Date,
  kinds: readonly CardKind[] = cardKindsFor(itemKind),
): Card[] {
  return kinds.map((cardKind) => newCard({ itemId, itemKind, cardKind, level }, now));
}

export interface RatingInput {
  correct: boolean;
  typo?: boolean;
  hintsUsed?: number;
  ms: number;
  expectedMs: number;
  stabilityDays?: number;
  selfRating?: RatingValue;
}

export function inferRating(input: RatingInput): RatingValue {
  if (input.selfRating !== undefined) return input.selfRating;
  if (!input.correct) return 1;
  if ((input.hintsUsed ?? 0) > 0 || input.typo === true || input.ms > input.expectedMs * 2)
    return 2;
  if (input.ms <= input.expectedMs * 0.6 && (input.stabilityDays ?? 0) >= 10) return 4;
  return 3;
}

export interface ReviewMeta {
  exerciseType: ExerciseType;
  ms: number;
  hintsUsed: number;
}

export interface ReviewOutcome {
  card: Card;
  previous: Card;
  log: ReviewLogRow;
  becameLeech: boolean;
}

export function reviewCard(
  card: Card,
  rating: RatingValue,
  now: Date,
  scheduler: Scheduler,
  meta: ReviewMeta,
): ReviewOutcome {
  const result = scheduler.engine.next(fromState(card.fsrs), now, rating);
  const state = clampInterval(toState(result.card), now, scheduler.config.maxIntervalDays);
  const becameLeech = !card.leech && state.lapses >= LEECH_LAPSES;
  const updated: Card = {
    ...card,
    due: state.due,
    state: state.state,
    leech: card.leech || state.lapses >= LEECH_LAPSES,
    fsrs: state,
  };
  return {
    card: updated,
    previous: card,
    becameLeech,
    log: {
      cardId: card.id,
      ts: toIso(now),
      rating,
      exerciseType: meta.exerciseType,
      ms: meta.ms,
      hintsUsed: meta.hintsUsed,
      fsrsLog: {
        rating: result.log.rating,
        state: result.log.state,
        due: toIso(result.log.due),
        stability: result.log.stability,
        difficulty: result.log.difficulty,
        scheduled_days: result.log.scheduled_days,
      },
    },
  };
}

export function undoReview(outcome: ReviewOutcome): {
  card: Card;
  removeLog: { cardId: string; ts: string };
} {
  return { card: outcome.previous, removeLog: { cardId: outcome.log.cardId, ts: outcome.log.ts } };
}

export function retrievability(card: Card, now: Date, scheduler: Scheduler): number {
  if (card.fsrs.state === STATE_NEW) return 0;
  return scheduler.engine.get_retrievability(fromState(card.fsrs), now, false);
}

export function isLeech(card: Pick<Card, 'fsrs'>): boolean {
  return card.fsrs.lapses >= LEECH_LAPSES;
}

export type ReviewFormat = 'recognition' | 'recall' | 'production';

export function formatForStability(card: Pick<Card, 'fsrs' | 'cardKind'>): ReviewFormat {
  if (card.fsrs.state === STATE_NEW || card.fsrs.state === STATE_LEARNING) return 'recognition';
  if (card.fsrs.stability < 7) return 'recognition';
  if (card.fsrs.stability < 30) return 'recall';
  return 'production';
}

export function newCardsForBatch(base: number, backlog: number, batchSize: number): number {
  return backlog > batchSize * BACKLOG_FACTOR ? Math.floor(base / 2) : base;
}

export interface DueCard {
  id: string;
  retrievability: number;
}

export interface CatchUpPlan {
  days: string[][];
  remaining: string[];
  perDayLimit: number;
}

export function planCatchUp(
  due: readonly DueCard[],
  normalCap: number,
  horizon: number = CATCH_UP_DAYS,
): CatchUpPlan {
  const perDayLimit = Math.floor(normalCap * BACKLOG_FACTOR);
  const ordered = [...due].sort(
    (a, b) => a.retrievability - b.retrievability || a.id.localeCompare(b.id),
  );
  const capacity = perDayLimit * horizon;
  const scheduled = ordered.slice(0, capacity);
  const remaining = ordered.slice(capacity).map((entry) => entry.id);
  const daysNeeded = Math.min(horizon, Math.max(1, Math.ceil(scheduled.length / perDayLimit)));
  const size = Math.ceil(scheduled.length / daysNeeded);
  const days: string[][] = [];
  for (let day = 0; day < daysNeeded; day += 1) {
    days.push(scheduled.slice(day * size, (day + 1) * size).map((entry) => entry.id));
  }
  return { days: scheduled.length === 0 ? [[]] : days, remaining, perDayLimit };
}

export interface QueueOptions {
  maxRun?: number;
}

export function interleave<T>(items: readonly T[], key: (item: T) => string, maxRun = 3): T[] {
  const pending = [...items];
  const out: T[] = [];
  let run = 0;
  let last = '';
  while (pending.length > 0) {
    let index = pending.findIndex((item) => key(item) !== last || run < maxRun);
    if (index === -1) index = 0;
    const [item] = pending.splice(index, 1);
    if (item === undefined) break;
    const current = key(item);
    run = current === last ? run + 1 : 1;
    last = current;
    out.push(item);
  }
  return out;
}

export function reviewQueue(
  cards: readonly Card[],
  now: Date,
  scheduler: Scheduler,
  cap: number,
  options: QueueOptions = {},
): Card[] {
  const due = cards
    .filter(
      (card) =>
        card.suspended === 0 &&
        card.fsrs.state !== STATE_NEW &&
        new Date(card.due).getTime() <= now.getTime(),
    )
    .map((card) => ({ card, r: retrievability(card, now, scheduler) }))
    .sort((a, b) => a.r - b.r || a.card.id.localeCompare(b.card.id))
    .slice(0, cap)
    .map((entry) => entry.card);
  return interleave(due, (card) => card.cardKind, options.maxRun ?? 3);
}

export function forecastLoad(
  cards: readonly Card[],
  now: Date,
  timeZone: string,
  days = 7,
): { date: DateKey; due: number }[] {
  const today = localDateKey(now, timeZone);
  const buckets = Array.from({ length: days }, (_, offset) => ({
    date: addDays(today, offset),
    due: 0,
  }));
  for (const card of cards) {
    if (card.suspended === 1 || card.fsrs.state === STATE_NEW) continue;
    const key = localDateKey(new Date(card.due), timeZone);
    const index = key <= today ? 0 : buckets.findIndex((bucket) => bucket.date === key);
    if (index >= 0) (buckets[index] as { date: DateKey; due: number }).due += 1;
  }
  return buckets;
}

export { Rating, State };
