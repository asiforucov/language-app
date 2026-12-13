import type { NarDb } from '@/data/db';
import { localDateKey } from '@/engine/dates';
import { emptyStreak, recordFullMission } from '@/engine/streak';
import { awardXp } from '@/engine/xp';
import { localTimeZone } from '@/lib/time-zone';
import { loadEvidence } from '../today/day-evidence';
import { missionFromRow, missionToRow, withDerivedStatuses } from '../today/mission-service';

export async function completeMissionIfDone(db: NarDb, now: Date): Promise<number> {
  const timeZone = localTimeZone();
  const date = localDateKey(now, timeZone);
  const mission = missionFromRow(await db.missions.get(date));
  if (!mission || mission.blocks.length === 0) return 0;
  const progress = new Map((await db.unitProgress.toArray()).map((row) => [row.unitId, row]));
  const synced = withDerivedStatuses(mission, progress, await loadEvidence(db, date, timeZone));
  if (!synced.blocks.every((block) => block.status === 'done')) return 0;
  const source = `mission:${date}`;
  if ((await db.xpLedger.where('source').equals(source).count()) > 0) return 0;
  await db.missions.put(missionToRow(synced));
  const amount = Math.round(awardXp({ kind: 'mission' }).amount);
  await db.xpLedger.add({ date, ts: now.toISOString(), source, amount });
  const streak = (await db.streak.get('me')) ?? emptyStreak();
  await db.streak.put(recordFullMission(streak, now, timeZone));
  return amount;
}
