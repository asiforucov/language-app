import type { NarDb } from '@/data/db';
import type { JournalRow } from '@/data/schemas';
import { localDateKey, type DateKey } from '@/engine/dates';
import { localTimeZone } from '@/lib/time-zone';

export type JournalLang = JournalRow['lang'];

export interface JournalDay {
  date: DateKey;
  entries: JournalRow[];
}

export async function loadJournal(db: NarDb): Promise<JournalRow[]> {
  const rows = await db.journal.toArray();
  return rows.sort((a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0));
}

export function groupByDay(rows: readonly JournalRow[]): JournalDay[] {
  const days = new Map<DateKey, JournalRow[]>();
  for (const row of rows) {
    const list = days.get(row.date);
    if (list) list.push(row);
    else days.set(row.date, [row]);
  }
  return [...days].map(([date, entries]) => ({ date, entries }));
}

export async function addEntry(
  db: NarDb,
  input: { text: string; lang: JournalLang },
  now: Date,
  zone: string = localTimeZone(),
): Promise<number> {
  const text = input.text.trim();
  if (text === '') throw new Error('An entry needs some text');
  return db.journal.add({ date: localDateKey(now, zone), text, lang: input.lang });
}

export async function updateEntry(db: NarDb, id: number, text: string): Promise<void> {
  const trimmed = text.trim();
  if (trimmed === '') throw new Error('An entry needs some text');
  await db.journal.update(id, { text: trimmed });
}

export async function removeEntry(db: NarDb, id: number): Promise<void> {
  await db.journal.delete(id);
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
