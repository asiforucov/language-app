import { syncProgress } from '@/app/shell-sync';
import type { NarDb } from '@/data/db';
import { sessionActivity } from '@/engine/activity';
import { scoreCheckpoint, type CheckpointResult } from '@/engine/checkpoint';
import { localDateKey } from '@/engine/dates';
import { summarise, type SessionState } from '@/engine/lesson-session';
import type { CefrLevel } from '@/engine/taxonomy';
import { localTimeZone } from '@/lib/time-zone';
import { recordXp } from '../gamification/xp-service';
import { clearStored, type CompletionResult } from '../lesson/lesson-persistence';
import { saveStamp } from '../passport/stamps';
import { recordDayActivity } from '../today/day-activity';
import type { CheckpointRun } from './checkpoint-data';

export interface CheckpointDetail {
  level: CefrLevel;
  city: string;
  date: string;
  result: CheckpointResult;
}

export function isCheckpointDetail(value: unknown): value is CheckpointDetail {
  if (typeof value !== 'object' || value === null) return false;
  const detail = value as Record<string, unknown>;
  return (
    typeof detail['level'] === 'string' &&
    typeof detail['city'] === 'string' &&
    typeof detail['date'] === 'string' &&
    typeof detail['result'] === 'object' &&
    detail['result'] !== null
  );
}

export async function finishCheckpoint(input: {
  db: NarDb;
  run: CheckpointRun;
  state: SessionState;
  now: Date;
}): Promise<CompletionResult> {
  const { db, run, state, now } = input;
  const timeZone = localTimeZone();
  const outcomes = new Map(state.history.map((entry) => [entry.outcome.exerciseId, entry.outcome]));
  const result = scoreCheckpoint(run.checkpoint, outcomes);
  const date = localDateKey(now, timeZone);
  let xp = 0;
  if (result.passed) {
    await saveStamp(
      db,
      run.level,
      {
        date,
        score: result.overall,
        sections: Object.fromEntries(result.sections.map((section) => [section.id, section.score])),
      },
      now,
    );
    xp = await recordXp(db, { kind: 'checkpoint' }, `checkpoint:${run.level}`, now, 'ever');
  }
  await recordDayActivity(db, { now, timeZone, activity: sessionActivity(state) });
  await clearStored(db, run.id);
  await syncProgress(db, now);
  const detail: CheckpointDetail = { level: run.level, city: run.city, date, result };
  return { summary: summarise(state), xp, bossPassed: result.passed, detail };
}
