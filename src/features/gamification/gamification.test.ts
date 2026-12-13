import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useToastStore } from '@/components/ui/Toast';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import type { Achievement, Quest } from '@/data/schemas';
import { createItemCards } from '@/engine/srs';
import { missionToRow } from '../today/mission-service';
import { awardAchievements } from './achievements-service';
import { afterSession } from './after-session';
import { completeMissionIfDone } from './mission-xp';
import { loadProgress } from './progress-data';
import { loadQuestBoard, questEvents, settleQuests } from './quests-service';

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

const now = new Date('2026-12-10T10:00:00Z');
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`gamification-${counter}`);
  useToastStore.getState().clear();
});

const achievement = (id: string, rule: unknown, titleAz = id): Achievement => ({
  id,
  group: 'journey',
  titleAz,
  descriptionAz: `${titleAz} haqqında`,
  icon: 'footprints',
  rule: rule as Achievement['rule'],
});

const quest = (
  id: string,
  cadence: 'daily' | 'weekly',
  rule: unknown,
  patch: Partial<Quest> = {},
): Quest => ({
  id,
  cadence,
  titleAz: id,
  rule: rule as Quest['rule'],
  xp: 20,
  ...patch,
});

describe('the progress snapshot', () => {
  it('reads lessons, units, stamps, bosses, missions, sounds, games and night lessons from the data', async () => {
    await opened.db.unitProgress.bulkPut([
      {
        unitId: 'u-a0-01',
        lessonsDone: ['l-a0-01-1', 'l-a0-01-2'],
        unlocked: true,
        bossScore: 1,
        completedAt: now.toISOString(),
      },
      { unitId: 'u-a0-02', lessonsDone: ['l-a0-02-1'], unlocked: true },
    ]);
    await opened.db.settings.put({
      key: 'stamps',
      value: { A0: { date: '2026-12-01' } },
      updatedAt: now.toISOString(),
    });
    await opened.db.settings.put({
      key: 'gameStats',
      value: { speed: { rounds: 3, answers: 40, right: 31 } },
      updatedAt: now.toISOString(),
    });
    await opened.db.xpLedger.bulkAdd([
      {
        date: '2026-12-09',
        ts: '2026-12-09T01:30:00.000Z',
        source: 'lesson:l-a0-01-1',
        amount: 10,
      },
      {
        date: '2026-12-09',
        ts: '2026-12-09T14:30:00.000Z',
        source: 'lesson:l-a0-01-2',
        amount: 10,
      },
    ]);
    const mission = (date: string, status: 'done' | 'todo') =>
      missionToRow({
        date,
        dayType: 'normal',
        estimatedMinutes: 20,
        reasons: [],
        blocks: [
          {
            id: 'b1',
            kind: 'game',
            strand: 'fluency',
            minutes: 10,
            payload: { kind: 'game', gameId: 'speed' },
            status,
          },
        ],
      });
    await opened.db.missions.bulkPut([
      mission('2026-12-08', 'done'),
      mission('2026-12-09', 'done'),
      mission('2026-12-10', 'todo'),
      mission('2026-11-20', 'done'),
    ]);
    const attempt = (exerciseId: string, correct: boolean, type?: 'dictation' | 'free-write') => ({
      exerciseId,
      ...(type ? { type } : {}),
      ts: now.toISOString(),
      correct,
      given: 'x',
      errorTags: [],
      ms: 1000,
      hintsUsed: 0,
      translationPeeks: 0,
    });
    await opened.db.attempts.bulkAdd([
      attempt('lab-sound-theta-abc12-1', true),
      attempt('lab-sound-theta-abc12-2', true),
      attempt('lab-sound-theta-abc12-3', false),
      attempt('lab-sound-short-long-i-abc12-1', true),
      attempt('ex-a0-01-001', true, 'dictation'),
      attempt('ex-a0-01-002', false, 'dictation'),
      attempt('t-intro-email', true, 'free-write'),
    ]);
    await opened.db.streak.put({ id: 'me', current: 2, longest: 9, freezes: 0, restDays: [] });
    await opened.db.immersionLog.add({ date: '2026-12-09', minutes: 90, kind: 'video' });

    const progress = await loadProgress(opened.db, now);
    expect(progress.lessons).toBe(3);
    expect(progress.units).toBe(1);
    expect(progress.stamps.has('A0')).toBe(true);
    expect(progress.perfectBoss).toBe(true);
    expect(progress.longestStreak).toBe(9);
    expect(progress.fullMissionsByMonth).toEqual({ '2026-12': 2, '2026-11': 1 });
    expect(progress.soundPairs).toEqual({ theta: 2, 'short-long-i': 1 });
    expect(progress.answersByType).toMatchObject({ dictation: 2, 'free-write': 1 });
    expect(progress.writingTasks).toBe(1);
    expect(progress.gameAnswers).toEqual({ speed: 31 });
    expect(progress.immersionHours).toBeCloseTo(1.5);
    expect(progress.nightLesson).toBe(true);
    expect(progress.reviewWindow(7)).toEqual({ answers: 0, correct: 0 });
  });

  it('counts words known only when they are firm', async () => {
    const cards = createItemCards('w-door#1', 'word', 'A0', new Date('2026-11-01T10:00:00Z'));
    await opened.db.cards.bulkPut(cards);
    expect((await loadProgress(opened.db, now)).wordsKnown).toBe(0);
  });
});

describe('achievements', () => {
  const defs = [
    achievement('ach-first', { kind: 'lessons', count: 1 }, 'İlk addım'),
    achievement('ach-many', { kind: 'lessons', count: 50 }),
  ];
  const loader = { achievements: () => Promise.resolve(defs) };

  it('awards what is earned once and never again', async () => {
    await opened.db.unitProgress.put({
      unitId: 'u-a0-01',
      lessonsDone: ['l-a0-01-1'],
      unlocked: true,
    });
    const first = await awardAchievements(opened.db, loader, now);
    expect(first.map((entry) => entry.id)).toEqual(['ach-first']);
    expect(await opened.db.achievements.toArray()).toEqual([
      { id: 'ach-first', earnedAt: now.toISOString() },
    ]);
    expect(await awardAchievements(opened.db, loader, new Date(now.getTime() + 1000))).toEqual([]);
  });

  it('does nothing when there are no definitions', async () => {
    expect(
      await awardAchievements(opened.db, { achievements: () => Promise.resolve([]) }, now),
    ).toEqual([]);
  });
});

describe('quests', () => {
  const pool = [
    quest('q-d-lesson', 'daily', { kind: 'lessons', count: 1 }, { achievable: true }),
    quest('q-d-reviews', 'daily', { kind: 'reviews', count: 3 }),
    quest('q-d-games', 'daily', { kind: 'game-rounds', count: 1 }),
    quest('q-w-lessons', 'weekly', { kind: 'lessons', count: 2 }, { freeze: true, xp: 60 }),
    quest('q-w-words', 'weekly', { kind: 'new-words', count: 3 }),
    quest('q-bad', 'daily', { kind: 'fixit', count: 1 }),
  ];
  const loader = { quests: () => Promise.resolve(pool) };

  it('picks three daily and two weekly quests and skips rules the app cannot record', async () => {
    const board = await loadQuestBoard(opened.db, loader, now);
    expect(board.daily).toHaveLength(3);
    expect(board.weekly).toHaveLength(2);
    expect(board.daily.map((view) => view.quest.id)).not.toContain('q-bad');
    expect(board.daily.every((view) => view.periodKey === '2026-12-10')).toBe(true);
    expect(board.weekly.every((view) => view.periodKey === '2026-W50')).toBe(true);
  });

  it('reads reviews, lessons, games and new words from the data in the right period', async () => {
    await opened.db.xpLedger.bulkAdd([
      { date: '2026-12-10', ts: now.toISOString(), source: 'lesson:l-a0-01-1', amount: 10 },
      { date: '2026-12-10', ts: now.toISOString(), source: 'game:speed:2026-12-10', amount: 8 },
      {
        date: '2026-12-02',
        ts: '2026-12-02T10:00:00.000Z',
        source: 'lesson:l-a0-01-0',
        amount: 10,
      },
    ]);
    await opened.db.reviewLogs.bulkAdd([
      {
        cardId: 'c1',
        ts: '2026-12-10T08:00:00.000Z',
        rating: 3,
        exerciseType: 'mcq-meaning',
        ms: 1,
        hintsUsed: 0,
        fsrsLog: null,
      },
      {
        cardId: 'c2',
        ts: '2026-12-10T08:01:00.000Z',
        rating: 1,
        exerciseType: 'mcq-meaning',
        ms: 1,
        hintsUsed: 0,
        fsrsLog: null,
      },
      {
        cardId: 'c3',
        ts: '2026-12-01T08:01:00.000Z',
        rating: 3,
        exerciseType: 'mcq-meaning',
        ms: 1,
        hintsUsed: 0,
        fsrsLog: null,
      },
    ]);
    await opened.db.cards.bulkPut(
      createItemCards('w-door#1', 'word', 'A0', new Date('2026-12-10T09:00:00Z')),
    );
    const events = await questEvents(opened.db, '2026-12-07', '2026-12-13', 'UTC');
    expect(events.filter((event) => event.type === 'review')).toHaveLength(2);
    expect(events.filter((event) => event.type === 'lesson')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'game')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'new-word')).toHaveLength(1);
  });

  it('pays a finished quest once, with its XP, and a freeze for the ones that give one', async () => {
    await opened.db.streak.put({ id: 'me', current: 3, longest: 3, freezes: 1, restDays: [] });
    await opened.db.xpLedger.bulkAdd([
      {
        date: '2026-12-09',
        ts: '2026-12-09T10:00:00.000Z',
        source: 'lesson:l-a0-01-1',
        amount: 10,
      },
      { date: '2026-12-10', ts: now.toISOString(), source: 'lesson:l-a0-01-2', amount: 10 },
    ]);
    const done = await settleQuests(opened.db, loader, now);
    const ids = done.map((view) => view.quest.id);
    expect(ids).toContain('q-w-lessons');
    const rows = await opened.db.xpLedger.where('source').startsWith('quest:').toArray();
    expect(rows.map((row) => row.amount).sort()).toEqual(done.map((view) => view.quest.xp).sort());
    expect((await opened.db.streak.get('me'))?.freezes).toBe(2);
    expect(await settleQuests(opened.db, loader, new Date(now.getTime() + 60_000))).toEqual([]);
    expect(await opened.db.xpLedger.where('source').startsWith('quest:').count()).toBe(rows.length);
  });
});

describe('the daily mission', () => {
  const mission = (status: 'done' | 'todo') =>
    missionToRow({
      date: '2026-12-10',
      dayType: 'normal',
      estimatedMinutes: 20,
      reasons: [],
      blocks: [
        {
          id: 'b1',
          kind: 'game',
          strand: 'fluency',
          minutes: 10,
          payload: { kind: 'game', gameId: 'speed' },
          status: 'done',
        },
        {
          id: 'b2',
          kind: 'review',
          strand: 'language',
          minutes: 10,
          payload: { kind: 'review', cardIds: [], rounds: 1 },
          status,
        },
      ],
    });

  it('stays quiet while a block is open', async () => {
    await opened.db.missions.put(mission('todo'));
    expect(await completeMissionIfDone(opened.db, now)).toBe(0);
    expect(await opened.db.xpLedger.count()).toBe(0);
  });

  it('gives 20 XP once when every block is done', async () => {
    await opened.db.missions.put(mission('done'));
    expect(await completeMissionIfDone(opened.db, now)).toBe(20);
    expect(await completeMissionIfDone(opened.db, now)).toBe(0);
    const rows = await opened.db.xpLedger.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ source: 'mission:2026-12-10', amount: 20 });
  });

  it('waits for the listening, speaking and game blocks until the learner did them', async () => {
    await opened.db.missions.put(
      missionToRow({
        date: '2026-12-10',
        dayType: 'normal',
        estimatedMinutes: 20,
        reasons: [],
        blocks: [
          {
            id: 'b1',
            kind: 'input',
            strand: 'input',
            minutes: 10,
            payload: {
              kind: 'input',
              item: { id: 'dl-a1-01-1', kind: 'dialogue', minutes: 6, done: false },
            },
            status: 'todo',
          },
          {
            id: 'b2',
            kind: 'game',
            strand: 'fluency',
            minutes: 10,
            payload: { kind: 'game', gameId: 'speed' },
            status: 'todo',
          },
        ],
      }),
    );
    expect(await completeMissionIfDone(opened.db, now)).toBe(0);
    await opened.db.attempts.add({
      exerciseId: 'lab-episode-dl-a1-01-1-episode-k1',
      ts: '2026-12-10T09:00:00.000Z',
      correct: true,
      given: 'x',
      errorTags: [],
      ms: 1000,
      hintsUsed: 0,
      translationPeeks: 0,
    });
    expect(await completeMissionIfDone(opened.db, now)).toBe(0);
    await opened.db.xpLedger.add({
      date: '2026-12-10',
      ts: now.toISOString(),
      source: 'game:speed:2026-12-10',
      amount: 5,
    });
    expect(await completeMissionIfDone(opened.db, now)).toBe(20);
  });

  it('does nothing without a mission', async () => {
    expect(await completeMissionIfDone(opened.db, now)).toBe(0);
  });
});

describe('after a session', () => {
  it('shows a toast for a new achievement and a finished quest, and survives a failing loader', async () => {
    await opened.db.unitProgress.put({
      unitId: 'u-a0-01',
      lessonsDone: ['l-a0-01-1'],
      unlocked: true,
    });
    await opened.db.xpLedger.add({
      date: '2026-12-10',
      ts: now.toISOString(),
      source: 'lesson:l-a0-01-1',
      amount: 10,
    });
    await afterSession(opened.db, now, {
      achievements: () =>
        Promise.resolve([achievement('ach-first', { kind: 'lessons', count: 1 }, 'İlk addım')]),
      quests: () =>
        Promise.resolve([
          quest('q-d-lesson', 'daily', { kind: 'lessons', count: 1 }, { achievable: true }),
          quest('q-d-b', 'daily', { kind: 'reviews', count: 99 }),
          quest('q-d-c', 'daily', { kind: 'game-rounds', count: 9 }),
          quest('q-w-a', 'weekly', { kind: 'lessons', count: 9 }),
          quest('q-w-b', 'weekly', { kind: 'new-words', count: 99 }),
        ]),
    });
    const titles = useToastStore.getState().items.map((item) => item.title);
    expect(titles).toContain('İlk addım');
    expect(titles).toContain('Tapşırıq tamamlandı');
    const failing = {
      achievements: () => Promise.reject(new Error('offline')),
      quests: () => Promise.reject(new Error('offline')),
    };
    await expect(afterSession(opened.db, now, failing)).resolves.toBeUndefined();
  });
});
