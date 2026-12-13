import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Achievement } from '@/data/schemas';
import { newlyEarned } from '@/engine/achievements';
import { loadProgress } from './progress-data';

export type AchievementLoader = Pick<ContentLoader, 'achievements'>;

export async function awardAchievements(
  db: NarDb,
  loader: AchievementLoader,
  now: Date,
): Promise<Achievement[]> {
  const defs = await loader.achievements();
  if (defs.length === 0) return [];
  const have = new Set((await db.achievements.toArray()).map((row) => row.id));
  const progress = await loadProgress(db, now);
  const fresh = new Set(newlyEarned(defs, progress, have));
  if (fresh.size === 0) return [];
  const stamp = now.toISOString();
  await db.achievements.bulkPut([...fresh].map((id) => ({ id, earnedAt: stamp })));
  return defs.filter((def) => fresh.has(def.id));
}
