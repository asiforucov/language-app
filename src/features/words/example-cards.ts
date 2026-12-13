import type { NarDb } from '@/data/db';
import type { CefrLevel } from '@/engine/taxonomy';
import { findDuplicate, mineSentence } from './words-data';

export interface ExampleItem {
  id: string;
  level: CefrLevel;
  example: { en: string; az: string };
}

export async function cardedExamples(
  db: NarDb,
  items: readonly ExampleItem[],
): Promise<Set<string>> {
  const customs = await db.customItems.toArray();
  return new Set(
    items
      .filter((item) => findDuplicate(customs, 'sentence', item.example.en))
      .map((item) => item.id),
  );
}

export async function addExamplesToCards(
  db: NarDb,
  items: readonly ExampleItem[],
  now: Date,
): Promise<number> {
  let added = 0;
  for (const item of items) {
    const outcome = await mineSentence(db, item.example, item.level, now);
    if (outcome === 'added') added += 1;
  }
  return added;
}
