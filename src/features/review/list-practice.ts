import type { NarDb } from '@/data/db';
import type { Card } from '@/data/schemas';
import type { ReviewSources } from '@/engine/review-format';
import { createItemCards } from '@/engine/srs';
import { forPractice } from './plan-review';

export function listScope(listId: string): string {
  return `list:${listId}`;
}

export async function listPracticeCards(
  db: NarDb,
  listId: string,
  sources: ReviewSources,
  now: Date,
): Promise<Card[]> {
  const ids = (await db.listItems.where('listId').equals(listId).toArray()).map(
    (row) => row.itemId,
  );
  const existing = await db.cards.where('itemId').anyOf(ids).toArray();
  const have = new Set(existing.map((card) => card.itemId));
  const fresh = ids
    .filter((id) => !have.has(id))
    .flatMap((id) => {
      const found = sources.sense(id);
      if (found) return createItemCards(id, 'word', found.word.cefr, now);
      const chunk = sources.chunk(id);
      return chunk ? createItemCards(id, 'chunk', chunk.cefr, now) : [];
    });
  if (fresh.length > 0) await db.cards.bulkAdd(fresh);
  return forPractice([...existing, ...fresh], now);
}
