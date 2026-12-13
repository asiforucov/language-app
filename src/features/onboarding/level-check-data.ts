import { syncShell } from '@/app/shell-sync';
import type { UnitSummary } from '@/data/content-types';
import type { NarDb } from '@/data/db';
import { localDateKey } from '@/engine/dates';
import { startUnitFor } from '@/engine/placement';
import type { CefrLevel } from '@/engine/taxonomy';
import { localTimeZone } from '@/lib/time-zone';
import { courseOrder, currentUnit } from '../today/course-position';
import { clearPlacementSession } from './onboarding-data';

export type Move = 'forward' | 'stay' | 'back';

export interface LevelCheckOutcome {
  checked: CefrLevel;
  move: { unitId: string; level: CefrLevel } | null;
}

export function moveOf(order: readonly string[], position: string, target: string): Move {
  const from = order.indexOf(position);
  const to = order.indexOf(target);
  if (from < 0 || to < 0 || to === from) return 'stay';
  return to > from ? 'forward' : 'back';
}

export function proposedUnit(level: CefrLevel, order: readonly string[], position: string): string {
  const suggested = startUnitFor(level, order);
  return suggested !== null && moveOf(order, position, suggested) === 'forward'
    ? suggested
    : position;
}

export async function loadPosition(
  db: NarDb,
  summaries: readonly UnitSummary[],
): Promise<string | null> {
  const [profile, rows] = await Promise.all([db.profile.get('me'), db.unitProgress.toArray()]);
  const ordered = courseOrder(summaries);
  const progress = new Map(rows.map((row) => [row.unitId, row]));
  const current = currentUnit(ordered, progress, profile?.startUnitId);
  return current?.id ?? ordered.at(-1)?.id ?? null;
}

async function dropUntouchedPlan(db: NarDb, now: Date): Promise<void> {
  const date = localDateKey(now, localTimeZone());
  const row = await db.missions.get(date);
  const touched = row?.blocks.some((block) => block.status === 'done' || block.status === 'doing');
  if (row && !touched) await db.missions.delete(date);
}

export async function applyLevelCheck(
  db: NarDb,
  outcome: LevelCheckOutcome,
  now: Date = new Date(),
): Promise<void> {
  await db.transaction('rw', db.profile, db.missions, db.lessonState, async () => {
    const profile = await db.profile.get('me');
    if (!profile) throw new Error('A level check needs a finished onboarding');
    await db.profile.put({
      ...profile,
      ...(outcome.move ? { startLevel: outcome.move.level, startUnitId: outcome.move.unitId } : {}),
      levelCheck: { at: now.toISOString(), level: outcome.checked },
    });
    if (outcome.move) await dropUntouchedPlan(db, now);
    await clearPlacementSession(db);
  });
  await syncShell(db, now);
}
