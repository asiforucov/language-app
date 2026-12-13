import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { createItemCards, createScheduler, reviewCard } from '@/engine/srs';
import { stubContent } from '@/test/content-stub';
import { goldenContext } from '@/test/golden';
import { loadStats } from './stats-data';

const golden = goldenContext();
const loader = stubContent();
const now = new Date('2026-12-10T10:00:00Z');
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`stats-data-${counter}`);
});

async function learn(ratings: (1 | 2 | 3 | 4)[]) {
  const scheduler = createScheduler();
  const meta = { exerciseType: 'mcq-meaning' as const, ms: 900, hintsUsed: 0 };
  const cards = [];
  const logs = [];
  for (const word of golden.words.values()) {
    for (const card of createItemCards(
      `${word.id}#1`,
      'word',
      word.cefr,
      new Date('2026-11-20T10:00:00Z'),
    )) {
      let current = card;
      let at = new Date('2026-11-20T10:00:00Z');
      for (const rating of ratings) {
        const outcome = reviewCard(current, rating, at, scheduler, meta);
        logs.push(outcome.log);
        current = outcome.card;
        at = new Date(at.getTime() + 2 * 86_400_000);
      }
      cards.push(current);
    }
  }
  await opened.db.cards.bulkPut(cards);
  await opened.db.reviewLogs.bulkAdd(logs);
}

describe('the stats model', () => {
  it('is empty and complete for a learner who has done nothing', async () => {
    const stats = await loadStats(opened.db, loader, now);
    expect(stats).toMatchObject({
      level: 'A0',
      unitsDone: 0,
      words: { known: 0, learning: 0 },
      chunks: { known: 0, learning: 0 },
      grammarMet: 0,
      daysActive: 0,
      xp: { total: 0, level: 0, rank: 0 },
      streak: { current: 0, longest: 0 },
      skills: {},
      goals: [],
    });
    expect(stats.heat).toHaveLength(53);
    expect(stats.weeks).toHaveLength(8);
    expect(stats.forecast).toHaveLength(14);
    expect(stats.retention).toEqual({ value: null, sample: 0 });
    expect(stats.pace).toMatchObject({ perDay: 0, date: null });
  });

  it('counts words by mastery band and shows a vocabulary value for the radar', async () => {
    await opened.db.profile.put({
      id: 'me',
      createdAt: now.toISOString(),
      startLevel: 'A1',
      startUnitId: 'u-a1-01',
      goals: [],
      interests: [],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    await learn([4, 4, 4, 4]);
    const stats = await loadStats(opened.db, loader, now);
    expect(stats.level).toBe('A1');
    expect(stats.words.known + stats.words.learning).toBe(golden.words.size);
    expect(stats.words.known).toBeGreaterThan(0);
    expect(stats.skills.vocabulary).toBeGreaterThan(0.5);
    expect(stats.retention.sample).toBeGreaterThan(0);
  });

  it('puts activity, streak, XP and finished units into the model', async () => {
    const unit = golden.unit;
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: unit.lessons.map((lesson) => lesson.id),
      unlocked: true,
      completedAt: now.toISOString(),
    });
    await opened.db.activity.bulkPut([
      { date: '2026-12-10', minutes: 45, input: 10, output: 5, language: 25, fluency: 5 },
      { date: '2026-12-09', minutes: 15, input: 5, output: 0, language: 10, fluency: 0 },
    ]);
    await opened.db.xpLedger.bulkAdd([
      { date: '2026-12-09', ts: '2026-12-09T10:00:00.000Z', source: 'lesson:x', amount: 150 },
      { date: '2026-12-10', ts: '2026-12-10T09:00:00.000Z', source: 'lesson:y', amount: 200 },
    ]);
    await opened.db.streak.put({
      id: 'me',
      current: 2,
      longest: 9,
      freezes: 0,
      restDays: [],
      lastActiveDate: '2026-12-10',
      lastActiveAt: now.toISOString(),
      settledThrough: '2026-12-10',
    });
    const stats = await loadStats(opened.db, loader, now);
    expect(stats.unitsDone).toBe(1);
    expect(stats.grammarMet).toBe(unit.grammarIds.length);
    expect(stats.daysActive).toBe(2);
    expect(stats.hours).toBeCloseTo(1);
    expect(stats.xp).toMatchObject({ total: 350, level: 2 });
    expect(stats.streak).toEqual({ current: 2, longest: 9 });
    const today = stats.heat.flat().find((cell) => cell.date === '2026-12-10');
    expect(today).toMatchObject({ minutes: 45, level: 3 });
    expect(stats.weeks.at(-1)?.total).toBeGreaterThan(0);
    expect(stats.pace.perDay).toBeGreaterThan(0);
    expect(stats.pace).toMatchObject({ date: null, slow: true, next: 'A2' });
  });

  it('ticks a level can-do by self-assessment or by its stamp, and a unit goal by evidence', async () => {
    await opened.db.profile.put({
      id: 'me',
      createdAt: now.toISOString(),
      startLevel: 'A1',
      startUnitId: 'u-a1-01',
      goals: [],
      interests: [],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    await opened.db.settings.put({
      key: 'canDo',
      value: ['A1:0'],
      updatedAt: now.toISOString(),
    });
    const before = await loadStats(opened.db, loader, now);
    expect(before.goals).toHaveLength(1);
    expect(before.goals[0]?.goals[0]).toMatchObject({ index: 0, done: true });
    expect(before.goals[0]?.stamped).toBe(false);
    expect(before.goals[0]?.units.every((unit) => !unit.done)).toBe(true);
    await opened.db.settings.put({
      key: 'canDo',
      value: [],
      updatedAt: now.toISOString(),
    });
    await opened.db.settings.put({
      key: 'stamps',
      value: { A1: { date: '2026-12-09' } },
      updatedAt: now.toISOString(),
    });
    const after = await loadStats(opened.db, loader, now);
    expect(after.goals[0]).toMatchObject({ stamped: true });
    expect(after.goals[0]?.goals.every((goal) => goal.done)).toBe(true);
  });
});
