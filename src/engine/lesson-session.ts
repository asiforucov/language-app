import type { Exercise, Lesson, Step } from '@/data/schemas';
import type { ErrorTag } from './error-tags';
import { baseExerciseId, isSelfRated, makeRetry, type RetryPool } from './retry-format';
import { createRng, hashSeed } from './rng';
import type { ExerciseType } from './taxonomy';
import { MAX_CONSECUTIVE_SAME_TYPE } from './content-rules';

export const MAX_RETRIES = 2;
export const RETRY_GAP_MIN = 3;
export const RETRY_GAP_MAX = 5;

export interface SessionItem {
  key: string;
  step: Step;
  exercise?: Exercise;
  retryOf?: string;
  attempt: number;
  closer?: boolean;
}

export function isFirstAttempt(item: SessionItem): boolean {
  return item.attempt === 0 && item.closer !== true;
}

export interface Outcome {
  exerciseId: string;
  type: ExerciseType;
  correct: boolean;
  almost: boolean;
  skipped: boolean;
  score: number;
  selfRated: boolean;
  hints: number;
  peeks: number;
  ms: number;
  tags: ErrorTag[];
  given: string;
}

export type SessionEvent =
  | { kind: 'teach'; key: string; known?: boolean }
  | { kind: 'answer'; key: string; outcome: Outcome }
  | { kind: 'skip'; key: string; outcome: Outcome };

export interface SessionDeps {
  lesson: Lesson;
  bank: ReadonlyMap<string, Exercise>;
  pool: RetryPool;
  exam?: boolean;
}

export interface SessionState {
  lessonId: string;
  items: SessionItem[];
  index: number;
  history: { key: string; outcome: Outcome }[];
  retries: Record<string, number>;
  closerAdded: boolean;
}

function exerciseItems(lesson: Lesson, bank: ReadonlyMap<string, Exercise>): SessionItem[] {
  const items: SessionItem[] = [];
  lesson.steps.forEach((step, index) => {
    const key = `s${index}`;
    if (step.type === 'exercise') {
      const exercise = bank.get(step.exerciseId);
      if (exercise) items.push({ key, step, exercise, attempt: 0 });
    } else {
      items.push({ key, step, attempt: 0 });
    }
  });
  return items;
}

function longestRun(items: readonly SessionItem[]): number {
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const item of items) {
    const type = item.exercise?.type ?? null;
    run = type !== null && type === previous ? run + 1 : type === null ? 0 : 1;
    previous = type;
    longest = Math.max(longest, run);
  }
  return longest;
}

export function peakEndOrder(items: readonly SessionItem[]): SessionItem[] {
  const difficulty = (item: SessionItem): number => item.exercise?.difficulty ?? 5;
  let start = items.length;
  while (start > 0 && items[start - 1]?.exercise) start -= 1;
  const run = items.slice(start);
  const last = run.at(-1);
  if (run.length < 2 || !last) return [...items];
  let easiest = last;
  for (const item of run) {
    if (difficulty(item) <= difficulty(easiest)) easiest = item;
  }
  if (easiest === last || difficulty(easiest) >= difficulty(last)) return [...items];
  const moved = [...items.slice(0, start), ...run.filter((item) => item !== easiest), easiest];
  const allowed = Math.max(MAX_CONSECUTIVE_SAME_TYPE, longestRun(items));
  return longestRun(moved) <= allowed ? moved : [...items];
}

export function startSession(deps: SessionDeps): SessionState {
  return {
    lessonId: deps.lesson.id,
    items: peakEndOrder(exerciseItems(deps.lesson, deps.bank)),
    index: 0,
    history: [],
    retries: {},
    closerAdded: false,
  };
}

export function currentItem(state: SessionState): SessionItem | undefined {
  return state.items[state.index];
}

export function isFinished(state: SessionState): boolean {
  return state.index >= state.items.length;
}

function retryGap(lessonId: string, key: string, attempt: number): number {
  const span = RETRY_GAP_MAX - RETRY_GAP_MIN + 1;
  return RETRY_GAP_MIN + (hashSeed(`${lessonId}:${key}:${attempt}`) % span);
}

function usedIds(state: SessionState): Set<string> {
  return new Set(state.items.flatMap((item) => (item.exercise ? [item.exercise.id] : [])));
}

function scheduleRetry(state: SessionState, item: SessionItem, deps: SessionDeps): SessionState {
  const authored = item.retryOf ?? item.key;
  const done = state.retries[authored] ?? 0;
  const original = state.items.find((candidate) => candidate.key === authored)?.exercise;
  if (!original || deps.exam === true || done >= MAX_RETRIES || isSelfRated(original.type)) {
    return state;
  }
  const attempt = done + 1;
  const rng = createRng(`${state.lessonId}:${authored}:${attempt}`);
  const exercise = makeRetry(original, deps.pool, rng, usedIds(state), attempt);
  const at = Math.min(
    state.items.length,
    state.index + 1 + retryGap(state.lessonId, authored, attempt),
  );
  const retry: SessionItem = {
    key: `${authored}r${attempt}`,
    step: { type: 'exercise', exerciseId: exercise.id },
    exercise,
    retryOf: authored,
    attempt,
  };
  return {
    ...state,
    items: [...state.items.slice(0, at), retry, ...state.items.slice(at)],
    retries: { ...state.retries, [authored]: attempt },
  };
}

function ensureCloser(state: SessionState, deps: SessionDeps): SessionState {
  if (deps.exam === true || !isFinished(state) || state.closerAdded) return state;
  const last = state.history.at(-1)?.outcome;
  if (!last || last.correct || last.selfRated) return state;
  const easy = state.history
    .filter(
      (entry) => entry.outcome.correct && !entry.outcome.selfRated && entry.outcome.hints === 0,
    )
    .map((entry) => state.items.find((item) => item.key === entry.key))
    .filter((item): item is SessionItem => item?.exercise !== undefined)
    .sort((a, b) => (a.exercise?.difficulty ?? 5) - (b.exercise?.difficulty ?? 5))[0];
  if (!easy?.exercise) return state;
  const closer: SessionItem = {
    key: 'closer',
    step: { type: 'exercise', exerciseId: easy.exercise.id },
    exercise: easy.exercise,
    attempt: 0,
    closer: true,
  };
  return { ...state, items: [...state.items, closer], closerAdded: true };
}

export function applyEvent(
  state: SessionState,
  event: SessionEvent,
  deps: SessionDeps,
): SessionState {
  const item = currentItem(state);
  if (!item || item.key !== event.key) return state;
  if (event.kind === 'teach') return ensureCloser({ ...state, index: state.index + 1 }, deps);
  const recorded: SessionState = {
    ...state,
    history: [...state.history, { key: event.key, outcome: event.outcome }],
  };
  const scheduled = event.outcome.correct ? recorded : scheduleRetry(recorded, item, deps);
  return ensureCloser({ ...scheduled, index: scheduled.index + 1 }, deps);
}

export function replay(deps: SessionDeps, events: readonly SessionEvent[]): SessionState | null {
  let state = startSession(deps);
  for (const event of events) {
    const before = state;
    state = applyEvent(state, event, deps);
    if (state === before) return null;
  }
  return state;
}

export type SegmentStatus = 'done' | 'current' | 'wrong' | 'todo';

export function segments(state: SessionState): SegmentStatus[] {
  return state.items.map((item, index) => {
    if (index === state.index) return 'current';
    if (index > state.index) return 'todo';
    const entry = state.history.find((candidate) => candidate.key === item.key);
    return entry && !entry.outcome.correct ? 'wrong' : 'done';
  });
}

export interface SessionSummary {
  exercises: number;
  firstTryCorrect: number;
  accuracy: number;
  wordsIntroduced: number;
  chunksIntroduced: number;
  retried: number;
  hintsUsed: number;
  peeks: number;
  weak: string[];
}

export function summarise(state: SessionState): SessionSummary {
  const firstTry = state.history.filter((entry) => {
    const item = state.items.find((candidate) => candidate.key === entry.key);
    return item !== undefined && isFirstAttempt(item);
  });
  const scored = firstTry.filter((entry) => !entry.outcome.selfRated);
  const right = scored.filter((entry) => entry.outcome.correct).length;
  const weak = [
    ...new Set(
      scored
        .filter((entry) => !entry.outcome.correct)
        .map((entry) => baseExerciseId(entry.outcome.exerciseId)),
    ),
  ];
  return {
    exercises: firstTry.length,
    firstTryCorrect: right,
    accuracy: scored.length === 0 ? 1 : right / scored.length,
    wordsIntroduced: state.items.filter((item) => item.step.type === 'intro-word').length,
    chunksIntroduced: state.items.filter((item) => item.step.type === 'intro-chunk').length,
    retried: Object.values(state.retries).reduce((sum, count) => sum + count, 0),
    hintsUsed: state.history.reduce((sum, entry) => sum + entry.outcome.hints, 0),
    peeks: state.history.reduce((sum, entry) => sum + entry.outcome.peeks, 0),
    weak,
  };
}

export function unitIdOfLesson(lessonId: string): string | null {
  const match = /^l-(a0|a1|a2|b1|b2|c1)-(\d{2})-\d+$/.exec(lessonId);
  return match ? `u-${match[1]}-${match[2]}` : null;
}
