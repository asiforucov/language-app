import { syncProgress } from '@/app/shell-sync';
import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { ErrorNotebookRow, Exercise } from '@/data/schemas';
import { sessionActivity } from '@/engine/activity';
import type { ErrorTag } from '@/engine/error-tags';
import { summarise, type SessionState } from '@/engine/lesson-session';
import { localTimeZone } from '@/lib/time-zone';
import { loadReachedUnits } from '../course/reached';
import type { CompletionResult } from '../lesson/lesson-persistence';
import { recordDayActivity } from '../today/day-activity';

export type FixitLoader = Pick<ContentLoader, 'unitSummaries' | 'unit'>;

export function loadRows(db: NarDb): Promise<ErrorNotebookRow[]> {
  return db.errorNotebook.toArray();
}

export async function resolveEntry(db: NarDb, id: number): Promise<void> {
  await db.errorNotebook.update(id, { resolved: 1 });
}

export async function resolveTag(db: NarDb, tag: ErrorTag): Promise<number[]> {
  const open = await db.errorNotebook
    .where('tag')
    .equals(tag)
    .and((row) => row.resolved === 0)
    .toArray();
  const ids = open.flatMap((row) => (row.id === undefined ? [] : [row.id]));
  await db.errorNotebook.bulkUpdate(ids.map((key) => ({ key, changes: { resolved: 1 as const } })));
  return ids;
}

export async function reopenRows(db: NarDb, ids: readonly number[]): Promise<void> {
  await db.errorNotebook.bulkUpdate(ids.map((key) => ({ key, changes: { resolved: 0 as const } })));
}

export function resolveForExercise(db: NarDb, tag: ErrorTag, exerciseId: string): Promise<number> {
  return db.errorNotebook
    .where('tag')
    .equals(tag)
    .and((row) => row.resolved === 0 && row.exerciseId === exerciseId)
    .modify({ resolved: 1 });
}

export async function loadFixitPool(db: NarDb, loader: FixitLoader): Promise<Exercise[]> {
  return (await loadReachedUnits(db, loader)).flatMap((unit) => unit.exercises);
}

export async function finishDrill(
  db: NarDb,
  state: SessionState,
  now: Date,
): Promise<CompletionResult> {
  await recordDayActivity(db, { now, timeZone: localTimeZone(), activity: sessionActivity(state) });
  await syncProgress(db, now);
  return { summary: summarise(state), xp: 0, bossPassed: null };
}
