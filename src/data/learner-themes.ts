import { preferredThemes } from '@/engine/interests';
import type { NarDb } from './db';

export async function loadPreferredThemes(db: NarDb): Promise<ReadonlySet<string>> {
  const profile = await db.profile.get('me');
  return preferredThemes(profile?.goals ?? [], profile?.interests ?? []);
}
