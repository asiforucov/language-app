import type { NarDb } from '@/data/db';

const KEY = 'canDo';

export async function setGoal(db: NarDb, level: string, index: number, on: boolean): Promise<void> {
  const row = await db.settings.get(KEY);
  const current = Array.isArray(row?.value)
    ? row.value.filter((entry): entry is string => typeof entry === 'string')
    : [];
  const id = `${level}:${index}`;
  const next = on ? [...new Set([...current, id])] : current.filter((entry) => entry !== id);
  await db.settings.put({ key: KEY, value: next, updatedAt: new Date().toISOString() });
}
