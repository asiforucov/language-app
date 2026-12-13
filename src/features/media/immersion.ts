import type { NarDb } from '@/data/db';
import type { ImmersionLogRow } from '@/data/schemas';
import { addDays, localDateKey } from '@/engine/dates';
import { weekStart } from '@/engine/stats';
import { awardXp, EMPTY_XP_CONTEXT } from '@/engine/xp';
import { localTimeZone } from '@/lib/time-zone';

export const IMMERSION_KINDS = [
  'video',
  'podcast',
  'film',
  'series',
  'game',
  'song',
  'reading',
  'other',
] as const;

export type ImmersionKind = (typeof IMMERSION_KINDS)[number];

export const MAX_ENTRY_MINUTES = 600;

export interface ImmersionEntry {
  what: string;
  kind: ImmersionKind;
  minutes: number;
  resourceId?: string;
}

export async function logImmersion(
  db: NarDb,
  entry: ImmersionEntry,
  now: Date,
): Promise<{ xp: number }> {
  const date = localDateKey(now, localTimeZone());
  const minutes = Math.round(entry.minutes);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > MAX_ENTRY_MINUTES) {
    throw new Error('Immersion minutes out of range');
  }
  await db.immersionLog.add({
    date,
    minutes,
    kind: entry.kind,
    ...(entry.what.trim() !== '' ? { note: entry.what.trim() } : {}),
    ...(entry.resourceId ? { resourceId: entry.resourceId } : {}),
  });
  const earned = (await db.xpLedger.where('date').equals(date).toArray())
    .filter((row) => row.source.startsWith('immersion:'))
    .reduce((sum, row) => sum + row.amount, 0);
  const award = awardXp(
    { kind: 'immersion', minutes },
    { ...EMPTY_XP_CONTEXT, earnedToday: { immersion: earned } },
  );
  const xp = Math.round(award.amount);
  if (xp > 0) {
    await db.xpLedger.add({ date, ts: now.toISOString(), source: `immersion:${date}`, amount: xp });
  }
  return { xp };
}

export interface ImmersionSummary {
  today: number;
  week: number;
  hours: number;
  recent: ImmersionLogRow[];
}

export async function loadImmersion(db: NarDb, now: Date): Promise<ImmersionSummary> {
  const today = localDateKey(now, localTimeZone());
  const monday = weekStart(today);
  const rows = await db.immersionLog.toArray();
  const sum = (inside: (row: ImmersionLogRow) => boolean) =>
    rows.filter(inside).reduce((total, row) => total + row.minutes, 0);
  return {
    today: sum((row) => row.date === today),
    week: sum((row) => row.date >= monday && row.date <= addDays(monday, 6)),
    hours: sum(() => true) / 60,
    recent: [...rows]
      .sort((a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0))
      .slice(0, 10),
  };
}
