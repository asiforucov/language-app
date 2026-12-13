import type { NarDb } from '@/data/db';
import { CEFR_LEVELS, type CefrLevel } from '@/engine/taxonomy';

const KEY = 'stamps';

export interface StampRecord {
  date: string;
  score: number;
  sections: Record<string, number>;
}

export type Stamps = Partial<Record<CefrLevel, StampRecord>>;

function parseRecord(value: unknown): StampRecord | null {
  if (typeof value !== 'object' || value === null) return null;
  const { date, score, sections } = value as Record<string, unknown>;
  if (typeof date !== 'string' || typeof score !== 'number') return null;
  const parts: Record<string, number> = {};
  if (typeof sections === 'object' && sections !== null) {
    for (const [id, part] of Object.entries(sections)) {
      if (typeof part === 'number') parts[id] = part;
    }
  }
  return { date, score, sections: parts };
}

export async function loadStamps(db: NarDb): Promise<Stamps> {
  const value: unknown = (await db.settings.get(KEY))?.value;
  const stamps: Stamps = {};
  if (typeof value !== 'object' || value === null) return stamps;
  for (const level of CEFR_LEVELS) {
    const record = parseRecord((value as Record<string, unknown>)[level]);
    if (record) stamps[level] = record;
  }
  return stamps;
}

export async function saveStamp(
  db: NarDb,
  level: CefrLevel,
  record: StampRecord,
  now: Date,
): Promise<StampRecord> {
  const stamps = await loadStamps(db);
  const before = stamps[level];
  const kept: StampRecord = before
    ? { ...record, date: before.date, score: Math.max(before.score, record.score) }
    : record;
  await db.settings.put({
    key: KEY,
    value: { ...stamps, [level]: kept },
    updatedAt: now.toISOString(),
  });
  return kept;
}
