import type { NarDb } from '@/data/db';
import type { Profile } from '@/data/schemas';
import type { Theme } from '@/engine/taxonomy';

export async function loadProfile(db: NarDb): Promise<Profile | null> {
  return (await db.profile.get('me')) ?? null;
}

export async function saveName(db: NarDb, name: string): Promise<void> {
  const profile = await db.profile.get('me');
  if (!profile) return;
  const { name: _old, ...rest } = profile;
  const trimmed = name.trim();
  await db.profile.put(trimmed === '' ? rest : { ...rest, name: trimmed });
}

export async function saveProfileMinutes(db: NarDb, minutes: number): Promise<void> {
  const profile = await db.profile.get('me');
  if (profile) await db.profile.put({ ...profile, dailyMinutes: minutes });
}

export async function saveGoals(db: NarDb, goals: readonly string[]): Promise<void> {
  const profile = await db.profile.get('me');
  if (profile) await db.profile.put({ ...profile, goals: [...goals] });
}

export async function saveInterests(db: NarDb, interests: readonly Theme[]): Promise<void> {
  const profile = await db.profile.get('me');
  if (profile) await db.profile.put({ ...profile, interests: [...interests] });
}
