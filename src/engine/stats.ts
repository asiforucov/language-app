import type { ActivityRow, ReviewLogRow } from '@/data/schemas';
import { emptyStrands, type StrandMinutes } from './activity';
import { addDays, dayDiff, type DateKey } from './dates';
import { CEFR_LEVELS, type CefrLevel } from './taxonomy';

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export function heatLevel(minutes: number): HeatLevel {
  if (minutes <= 0) return 0;
  if (minutes < 10) return 1;
  if (minutes < 30) return 2;
  if (minutes < 60) return 3;
  return 4;
}

export interface HeatCell {
  date: DateKey;
  minutes: number;
  level: HeatLevel;
  future: boolean;
}

function mondayIndex(key: DateKey): number {
  return (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function weekStart(key: DateKey): DateKey {
  return addDays(key, -mondayIndex(key));
}

export function heatmap(rows: readonly ActivityRow[], today: DateKey, weeks = 53): HeatCell[][] {
  const minutes = new Map(rows.map((row) => [row.date, row.minutes]));
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDays(first, week * 7 + day);
      const value = minutes.get(date) ?? 0;
      return { date, minutes: value, level: heatLevel(value), future: date > today };
    }),
  );
}

export interface WeekBar {
  from: DateKey;
  strands: StrandMinutes;
  total: number;
}

export function weeklyStrands(rows: readonly ActivityRow[], today: DateKey, weeks = 8): WeekBar[] {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const bars: WeekBar[] = Array.from({ length: weeks }, (_, index) => ({
    from: addDays(first, index * 7),
    strands: emptyStrands(),
    total: 0,
  }));
  for (const row of rows) {
    if (row.date > today) continue;
    const bar = bars[Math.floor(dayDiff(first, row.date) / 7)];
    if (!bar) continue;
    bar.strands.input += row.input;
    bar.strands.output += row.output;
    bar.strands.language += row.language;
    bar.strands.fluency += row.fluency;
    bar.total += row.input + row.output + row.language + row.fluency;
  }
  return bars;
}

export const RETENTION_TARGET = 0.9;
export const RETENTION_MIN_SAMPLE = 20;
export const RETENTION_DAYS = 30;

export interface Retention {
  value: number | null;
  sample: number;
}

function stateBefore(log: ReviewLogRow): number | null {
  const entry: unknown = log.fsrsLog;
  if (typeof entry !== 'object' || entry === null || !('state' in entry)) return null;
  return typeof entry.state === 'number' ? entry.state : null;
}

export function trueRetention(logs: readonly ReviewLogRow[], since: Date): Retention {
  let sample = 0;
  let recalled = 0;
  for (const log of logs) {
    if (new Date(log.ts).getTime() < since.getTime()) continue;
    const before = stateBefore(log);
    if (before !== 2 && before !== 3) continue;
    sample += 1;
    if (log.rating >= 2) recalled += 1;
  }
  return { value: sample >= RETENTION_MIN_SAMPLE ? recalled / sample : null, sample };
}

export const LEVEL_HOURS: Readonly<Record<CefrLevel, number>> = {
  A0: 28,
  A1: 100,
  A2: 200,
  B1: 400,
  B2: 600,
  C1: 800,
};

export const IMMERSION_WEIGHT = 0.5;
export const PACE_DAYS = 28;

export interface ImmersionDay {
  date: DateKey;
  minutes: number;
}

export function hoursDone(
  activity: readonly ActivityRow[],
  immersion: readonly ImmersionDay[],
): number {
  const app = activity.reduce((sum, row) => sum + row.minutes, 0);
  const watched = immersion.reduce((sum, row) => sum + row.minutes, 0);
  return (app + watched * IMMERSION_WEIGHT) / 60;
}

export function hoursPerDay(
  activity: readonly ActivityRow[],
  immersion: readonly ImmersionDay[],
  today: DateKey,
  days = PACE_DAYS,
): number {
  const from = addDays(today, -(days - 1));
  const inside = <T extends { date: DateKey }>(row: T) => row.date >= from && row.date <= today;
  return hoursDone(activity.filter(inside), immersion.filter(inside)) / days;
}

export const MAX_FORECAST_DAYS = 1095;

export interface LevelForecast {
  next: CefrLevel | null;
  hoursLeft: number;
  date: DateKey | null;
  slow: boolean;
}

export function levelForecast(
  level: CefrLevel,
  done: number,
  perDay: number,
  today: DateKey,
): LevelForecast {
  const next = CEFR_LEVELS[CEFR_LEVELS.indexOf(level) + 1] ?? null;
  const hoursLeft = Math.max(0, LEVEL_HOURS[level] - done);
  const none = { next, hoursLeft, date: null, slow: false };
  if (next === null) return none;
  if (hoursLeft === 0) return { ...none, date: today };
  if (perDay <= 0) return none;
  const days = Math.ceil(hoursLeft / perDay);
  if (days > MAX_FORECAST_DAYS) return { ...none, slow: true };
  return { ...none, date: addDays(today, days) };
}
