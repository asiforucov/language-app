import Dexie from 'dexie';
import type { NarDb } from '@/data/db';
import { emptyStreak, settle } from '@/engine/streak';
import { CEFR_LEVELS, cefrIndex, type CefrLevel } from '@/engine/taxonomy';
import { localTimeZone } from '@/lib/time-zone';
import { useShellStore, type ShellStats } from './shell-store';

function levelOfUnit(unitId: string): CefrLevel | null {
  const found = /^u-(a0|a1|a2|b1|b2|c1)-\d{2}$/.exec(unitId)?.[1]?.toUpperCase();
  return CEFR_LEVELS.find((level) => level === found) ?? null;
}

export async function shellStats(db: NarDb, now: Date): Promise<ShellStats> {
  const [profile, progress, streak, due, xp] = await Promise.all([
    db.profile.get('me'),
    db.unitProgress.toArray(),
    db.streak.get('me'),
    db.cards
      .where('[suspended+due]')
      .between([0, Dexie.minKey], [0, now.toISOString()], true, true)
      .and((card) => card.fsrs.state !== 0)
      .count(),
    db.xpLedger.toArray(),
  ]);
  const reached = progress
    .filter((row) => row.lessonsDone.length > 0 || row.completedAt !== undefined)
    .map((row) => levelOfUnit(row.unitId))
    .filter((level): level is CefrLevel => level !== null);
  const level = [profile?.startLevel ?? 'A0', ...reached].reduce<CefrLevel>(
    (best, next) => (cefrIndex(next) > cefrIndex(best) ? next : best),
    'A0',
  );
  return {
    level,
    dueCount: due,
    streakDays: settle(streak ?? emptyStreak(), now, localTimeZone()).current,
    xp: xp.reduce((sum, row) => sum + row.amount, 0),
  };
}

export async function syncShell(db: NarDb, now: Date = new Date()): Promise<void> {
  useShellStore.getState().setShell(await shellStats(db, now));
}

export async function syncProgress(db: NarDb, now: Date = new Date()): Promise<void> {
  await syncShell(db, now);
  try {
    const { afterSession } = await import('@/features/gamification/after-session');
    await afterSession(db, now);
  } catch {
    return;
  }
}
