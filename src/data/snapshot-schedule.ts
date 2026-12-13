import type { NarDb } from './db';

const INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export async function snapshotDue(db: NarDb, now: Date): Promise<boolean> {
  const latest = await db.snapshots.orderBy('ts').last();
  return !latest || now.getTime() - new Date(latest.ts).getTime() >= INTERVAL_MS;
}

export async function runWeeklySnapshot(db: NarDb, now: Date): Promise<void> {
  if (!(await snapshotDue(db, now))) return;
  const { takeSnapshot } = await import('./backup');
  await takeSnapshot(db, now);
}
