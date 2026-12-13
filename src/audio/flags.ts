import type { NarDb } from '@/data/db';

export async function loadFlaggedKeys(db: NarDb): Promise<Set<string>> {
  return new Set((await db.clipFlags.toArray()).map((row) => row.clipId));
}

export async function flagClip(db: NarDb, key: string, now: Date = new Date()): Promise<void> {
  await db.clipFlags.put({ clipId: key, ts: now.toISOString() });
}
