import type { ErrorNotebookRow, Exercise } from '@/data/schemas';
import { addDays, localDateKey } from '@/engine/dates';
import { isErrorTag, type ErrorTag } from '@/engine/error-tags';
import { createRng } from '@/engine/rng';
import { interleave } from '@/engine/srs';

export type Trend = 'down' | 'up' | 'flat';

export interface TagSummary {
  tag: ErrorTag;
  open: number;
  thisWeek: number;
  lastWeek: number;
  daily: number[];
  trend: Trend;
  latest: ErrorNotebookRow[];
}

export const SPARK_DAYS = 14;
export const FIXIT_SIZE = 8;
const LATEST_ENTRIES = 5;
const SELF_RATED: ReadonlySet<string> = new Set([
  'speak-aloud',
  'shadow',
  'timed-talk',
  'free-write',
]);

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function trendOf(thisWeek: number, lastWeek: number): Trend {
  if (thisWeek < lastWeek) return 'down';
  if (thisWeek > lastWeek) return 'up';
  return 'flat';
}

export function summariseErrors(
  rows: readonly ErrorNotebookRow[],
  now: Date,
  timeZone: string,
): TagSummary[] {
  const today = localDateKey(now, timeZone);
  const oldest = addDays(today, -(SPARK_DAYS - 1));
  const slots = new Map(
    Array.from({ length: SPARK_DAYS }, (_, index) => [addDays(oldest, index), index] as const),
  );
  const byTag = new Map<ErrorTag, ErrorNotebookRow[]>();
  for (const row of rows) {
    if (!isErrorTag(row.tag)) continue;
    const list = byTag.get(row.tag);
    if (list) list.push(row);
    else byTag.set(row.tag, [row]);
  }

  const summaries: TagSummary[] = [];
  for (const [tag, list] of byTag) {
    const open = list.filter((row) => row.resolved === 0);
    if (open.length === 0) continue;
    const daily = Array.from({ length: SPARK_DAYS }, () => 0);
    for (const row of list) {
      const slot = slots.get(localDateKey(new Date(row.ts), timeZone));
      if (slot !== undefined) daily[slot] = (daily[slot] ?? 0) + 1;
    }
    const thisWeek = sum(daily.slice(SPARK_DAYS / 2));
    const lastWeek = sum(daily.slice(0, SPARK_DAYS / 2));
    summaries.push({
      tag,
      open: open.length,
      thisWeek,
      lastWeek,
      daily,
      trend: trendOf(thisWeek, lastWeek),
      latest: [...open].sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, LATEST_ENTRIES),
    });
  }
  return summaries.sort(
    (a, b) => b.open - a.open || b.thisWeek - a.thisWeek || a.tag.localeCompare(b.tag),
  );
}

export function fixitCandidates(pool: readonly Exercise[], tag: ErrorTag): Exercise[] {
  return pool.filter(
    (exercise) => exercise.errorTags?.includes(tag) === true && !SELF_RATED.has(exercise.type),
  );
}

export function tagsWithExercises(pool: readonly Exercise[]): Set<ErrorTag> {
  const tags = new Set<ErrorTag>();
  for (const exercise of pool) {
    if (SELF_RATED.has(exercise.type)) continue;
    for (const tag of exercise.errorTags ?? []) tags.add(tag);
  }
  return tags;
}

export function pickFixit(input: {
  pool: readonly Exercise[];
  tag: ErrorTag;
  pastIds: readonly string[];
  seed: string;
  size?: number;
}): Exercise[] {
  const candidates = fixitCandidates(input.pool, input.tag);
  const past = new Set(input.pastIds);
  const rng = createRng(input.seed);
  const own = rng.shuffle(candidates.filter((exercise) => past.has(exercise.id)));
  const rest = rng.shuffle(candidates.filter((exercise) => !past.has(exercise.id)));
  const picked = [...own, ...rest].slice(0, input.size ?? FIXIT_SIZE);
  return interleave(picked, (exercise) => exercise.type);
}
