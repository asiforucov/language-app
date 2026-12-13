import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { dueWordCard } from '@/features/review/review-fixtures';
import { shellStats, syncShell } from './shell-sync';
import { useShellStore } from './shell-store';

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

const now = new Date('2026-12-10T10:00:00Z');
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`shell-sync-${counter}`);
  useShellStore.setState({ level: 'A0', dueCount: 0, streakDays: 0, xp: 0 });
});

describe('shell stats from the database', () => {
  it('starts at A0 with nothing due and no streak', async () => {
    expect(await shellStats(opened.db, now)).toEqual({
      level: 'A0',
      dueCount: 0,
      streakDays: 0,
      xp: 0,
    });
  });

  it('counts due cards but not new ones or ones due later', async () => {
    const due = dueWordCard('w-friend#1', now, 2);
    const later = { ...dueWordCard('w-name#1', now, -3), id: 'later' };
    const fresh = {
      ...dueWordCard('w-city#1', now, 1),
      id: 'fresh',
      fsrs: { ...due.fsrs, state: 0 },
    };
    await opened.db.cards.bulkPut([due, later, fresh]);
    expect((await shellStats(opened.db, now)).dueCount).toBe(1);
  });

  it('follows the highest level the learner has reached or started with', async () => {
    await opened.db.profile.put({
      id: 'me',
      createdAt: now.toISOString(),
      startLevel: 'A1',
      goals: [],
      interests: [],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    expect((await shellStats(opened.db, now)).level).toBe('A1');
    await opened.db.unitProgress.put({
      unitId: 'u-a2-01',
      lessonsDone: ['l-a2-01-1'],
      unlocked: true,
    });
    expect((await shellStats(opened.db, now)).level).toBe('A2');
    await opened.db.unitProgress.put({ unitId: 'u-b1-01', lessonsDone: [], unlocked: true });
    expect((await shellStats(opened.db, now)).level).toBe('A2');
  });

  it('shows the streak that is still alive and writes it to the shell store', async () => {
    await opened.db.streak.put({
      id: 'me',
      current: 5,
      longest: 5,
      freezes: 0,
      restDays: [],
      lastActiveDate: '2026-12-10',
      lastActiveAt: '2026-12-10T08:00:00Z',
      settledThrough: '2026-12-10',
    });
    await syncShell(opened.db, now);
    expect(useShellStore.getState().streakDays).toBe(5);
  });

  it('adds up the XP ledger', async () => {
    await opened.db.xpLedger.bulkAdd([
      { date: '2026-12-09', ts: '2026-12-09T10:00:00.000Z', source: 'lesson:a', amount: 40 },
      {
        date: '2026-12-10',
        ts: '2026-12-10T09:00:00.000Z',
        source: 'game:speed:2026-12-10',
        amount: 12,
      },
    ]);
    expect((await shellStats(opened.db, now)).xp).toBe(52);
    await syncShell(opened.db, now);
    expect(useShellStore.getState().xp).toBe(52);
  });
});
