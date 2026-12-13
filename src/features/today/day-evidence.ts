import type { NarDb } from '@/data/db';
import { addDays, isoWeekKey, localDateKey, type DateKey } from '@/engine/dates';
import type { Evidence } from '@/engine/mission-queues';
import { CEFR_LEVELS } from '@/engine/taxonomy';
import { loadStamps } from '../passport/stamps';

export async function loadEvidence(db: NarDb, date: DateKey, timeZone: string): Promise<Evidence> {
  const since = `${addDays(date, -1)}T00:00:00.000Z`;
  const [xp, attempts, stamps, reflection] = await Promise.all([
    db.xpLedger.where('date').equals(date).toArray(),
    db.attempts.where('ts').aboveOrEqual(since).toArray(),
    loadStamps(db),
    db.reflections.get(isoWeekKey(date)),
  ]);
  const today = attempts.filter((attempt) => localDateKey(new Date(attempt.ts), timeZone) === date);
  return {
    date,
    xpSources: new Set(xp.map((row) => row.source)),
    exerciseIds: today.map((attempt) => attempt.exerciseId),
    exerciseTypes: new Set(today.flatMap((attempt) => (attempt.type ? [attempt.type] : []))),
    stamped: new Set(CEFR_LEVELS.filter((level) => stamps[level] !== undefined)),
    reflected: reflection !== undefined,
  };
}
