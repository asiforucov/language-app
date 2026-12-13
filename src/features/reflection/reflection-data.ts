import type { NarDb } from '@/data/db';
import type { Reflection } from '@/data/schemas';
import { isoWeekKey, localDateKey, weekdayOf, type DateKey } from '@/engine/dates';
import { localTimeZone } from '@/lib/time-zone';

export { weekdayOf };

export const SUNDAY = 0;
export const SNOOZE_KEY = 'narenglish:reflection-snoozed';

export interface ReflectionDay {
  date: DateKey;
  week: string;
  sunday: boolean;
}

export function reflectionDay(now: Date, zone: string = localTimeZone()): ReflectionDay {
  const date = localDateKey(now, zone);
  return { date, week: isoWeekKey(date), sunday: weekdayOf(date) === SUNDAY };
}

export async function loadReflections(db: NarDb): Promise<Reflection[]> {
  const rows = await db.reflections.toArray();
  return rows.sort((a, b) => b.week.localeCompare(a.week));
}

export interface ReflectionInput {
  confidence: number;
  focus: string;
}

export async function saveReflection(
  db: NarDb,
  input: ReflectionInput,
  now: Date,
  zone: string = localTimeZone(),
): Promise<Reflection> {
  const day = reflectionDay(now, zone);
  const row: Reflection = {
    week: day.week,
    date: day.date,
    confidence: input.confidence,
    focus: input.focus.trim().slice(0, 300),
    updatedAt: now.toISOString(),
  };
  await db.reflections.put(row);
  return row;
}

export function reflectionDue(day: ReflectionDay, answered: readonly Reflection[]): boolean {
  return day.sunday && !answered.some((row) => row.week === day.week);
}
