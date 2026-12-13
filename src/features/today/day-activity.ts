import type { NarDb } from '@/data/db';
import type { SessionActivity } from '@/engine/activity';
import { localDateKey } from '@/engine/dates';
import { emptyStreak, recordActivity, type StreakState } from '@/engine/streak';

export async function recordDayActivity(
  db: NarDb,
  input: { now: Date; timeZone: string; activity: SessionActivity; shortMissionDone?: boolean },
): Promise<StreakState> {
  const { now, timeZone, activity } = input;
  const date = localDateKey(now, timeZone);
  const before = await db.activity.get(date);
  const row = {
    date,
    minutes: round((before?.minutes ?? 0) + activity.minutes),
    input: round((before?.input ?? 0) + activity.strands.input),
    output: round((before?.output ?? 0) + activity.strands.output),
    language: round((before?.language ?? 0) + activity.strands.language),
    fluency: round((before?.fluency ?? 0) + activity.strands.fluency),
  };
  await db.activity.put(row);
  const streak = (await db.streak.get('me')) ?? emptyStreak();
  const next = recordActivity(streak, {
    now,
    timeZone,
    minutes: row.minutes,
    ...(input.shortMissionDone ? { shortMissionDone: true } : {}),
  });
  await db.streak.put(next);
  return next;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
