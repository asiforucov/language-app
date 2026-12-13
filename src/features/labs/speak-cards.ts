import type { NarDb } from '@/data/db';
import { loadSettings } from '@/data/settings';
import { createScheduler, reviewCard, type RatingValue } from '@/engine/srs';

export function ratingOfScore(score: number): RatingValue {
  return (Math.round(Math.min(1, Math.max(0, score)) * 3) + 1) as RatingValue;
}

export async function applyChunkRating(
  db: NarDb,
  chunkIds: readonly string[],
  rating: RatingValue,
  now: Date,
): Promise<number> {
  const ids = chunkIds.filter((id) => id.startsWith('ch-'));
  if (ids.length === 0) return 0;
  const settings = await loadSettings(db);
  const scheduler = createScheduler({
    desiredRetention: settings.desiredRetention,
    maxIntervalDays: settings.maxIntervalDays,
  });
  let updated = 0;
  for (const id of ids) {
    const cards = await db.cards.where('itemId').equals(id).toArray();
    const card = cards.find((entry) => entry.cardKind === 'recall') ?? cards[0];
    if (!card || card.suspended === 1) continue;
    const reviewed = reviewCard(card, rating, now, scheduler, {
      exerciseType: 'speak-aloud',
      ms: 0,
      hintsUsed: 0,
    });
    await db.transaction('rw', db.cards, db.reviewLogs, async () => {
      await db.cards.put(reviewed.card);
      await db.reviewLogs.add(reviewed.log);
    });
    updated += 1;
  }
  return updated;
}
