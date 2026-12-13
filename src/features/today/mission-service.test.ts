import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UnitSummary } from '@/data/content-types';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { resourceSchema, type Checkpoint } from '@/data/schemas';
import { saveSetting } from '@/data/settings';
import { isoWeekKey } from '@/engine/dates';
import type { Mission } from '@/engine/session-builder';
import type { StreakState } from '@/engine/streak';
import { z } from '@/lib/zod';
import { saveStamp } from '../passport/stamps';
import { dueWordCard } from '../review/review-fixtures';
import { stubContent } from '@/test/content-stub';
import { goldenContext } from '@/test/golden';
import {
  loadToday,
  markBlock,
  missionFromRow,
  missionToRow,
  playable,
  type TodayData,
  type TodayLoader,
} from './mission-service';

vi.mock('@/lib/time-zone', () => ({ localTimeZone: () => 'UTC' }));

const golden = goldenContext();
const unit = golden.unit;
const summary: UnitSummary = {
  id: unit.id,
  level: unit.level,
  order: unit.order,
  titleAz: unit.titleAz,
  titleEn: unit.titleEn,
  canDoAz: unit.canDoAz,
  canDoEn: unit.canDoEn,
  themes: unit.themes,
  estimatedMinutes: unit.estimatedMinutes,
  wordCount: unit.wordIds.length,
  chunkCount: unit.chunkIds.length,
  exerciseCount: unit.exercises.length,
  hasStory: true,
};
const loader: TodayLoader = {
  ...stubContent(),
  unitSummaries: () => Promise.resolve([summary]),
  unit: (id) => Promise.resolve(id === unit.id ? unit : null),
};

const morning = new Date('2026-12-10T08:00:00Z');
let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`today-${counter}`);
  await opened.db.profile.put({
    id: 'me',
    createdAt: morning.toISOString(),
    startLevel: 'A1',
    goals: [],
    interests: [],
    dailyMinutes: 60,
    onboardingDone: true,
  });
});

async function seedDue(count: number) {
  const words = [...golden.words.values()].slice(0, count);
  await opened.db.cards.bulkPut(
    words.map((word, index) => dueWordCard(`${word.id}#1`, morning, 2 + index)),
  );
}

describe('planning today', () => {
  it('on the very first day plans the next lessons of the unit, with nothing to review', async () => {
    const today = await loadToday(opened.db, loader, morning);
    const kinds = today.mission.blocks.map((block) => block.kind);
    expect(kinds).not.toContain('review');
    expect(kinds).not.toContain('warmup');
    expect(kinds).toContain('lesson');
    expect(today.mission.dayType).toBe('normal');
    expect(today.mission.estimatedMinutes).toBe(60);
    expect(today.next?.lessonId).toBe(unit.lessons[0]?.id);
    expect(today.due).toBe(0);
    expect(today.forecast).toHaveLength(7);
    expect(today.goalMinutes).toBe(60);
  });

  it('adds a warm-up and a review block when cards are due', async () => {
    await seedDue(6);
    const today = await loadToday(opened.db, loader, morning);
    const kinds = today.mission.blocks.map((block) => block.kind);
    expect(kinds.slice(0, 2)).toEqual(['warmup', 'review']);
    expect(today.due).toBe(6);
  });

  it('offers a fix-it block for the most frequent mistake that has exercises to drill', async () => {
    const tagged = {
      ...unit,
      exercises: unit.exercises.map((exercise) => ({
        ...exercise,
        errorTags: ['article' as const],
      })),
    };
    const drilling: TodayLoader = {
      ...stubContent(),
      unitSummaries: () => Promise.resolve([summary]),
      unit: (id) => Promise.resolve(id === unit.id ? tagged : null),
    };
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: unit.lessons.map((lesson) => lesson.id),
      unlocked: true,
      completedAt: morning.toISOString(),
    });
    const wrong = (tag: 'article' | 'plural', index: number) => ({
      tag,
      ts: new Date(morning.getTime() - index * 3_600_000).toISOString(),
      exerciseId: `ex-${tag}-${index}`,
      given: 'x',
      resolved: 0 as const,
    });
    await opened.db.errorNotebook.bulkAdd([
      ...[1, 2, 3, 4, 5, 6].map((index) => wrong('article', index)),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((index) => wrong('plural', index)),
    ]);

    const today = await loadToday(opened.db, drilling, morning);
    const fixit = today.blocks.find((block) => block.kind === 'fixit');
    expect(fixit?.payload).toMatchObject({ kind: 'fixit', tag: 'article' });
    expect(fixit?.href).toBe(`/fixit/article?block=${fixit?.id ?? ''}`);
  });

  it('plans no fix-it block when no reached exercise carries the mistake tag', async () => {
    await opened.db.errorNotebook.bulkAdd(
      [1, 2, 3, 4, 5, 6].map((index) => ({
        tag: 'article' as const,
        ts: new Date(morning.getTime() - index * 3_600_000).toISOString(),
        exerciseId: `ex-article-${index}`,
        given: 'x',
        resolved: 0 as const,
      })),
    );
    const today = await loadToday(opened.db, loader, morning);
    expect(today.blocks.map((block) => block.kind)).not.toContain('fixit');
  });

  it('keeps the plan for the whole day even when the facts change', async () => {
    await seedDue(6);
    const first = await loadToday(opened.db, loader, morning);
    await opened.db.cards.clear();
    const second = await loadToday(opened.db, loader, new Date('2026-12-10T15:00:00Z'));
    expect(second.mission).toEqual(first.mission);
    expect(await opened.db.missions.count()).toBe(1);
  });

  it('plans a new day the next day', async () => {
    await loadToday(opened.db, loader, morning);
    const next = await loadToday(opened.db, loader, new Date('2026-12-11T08:00:00Z'));
    expect(next.date).toBe('2026-12-11');
    expect(await opened.db.missions.count()).toBe(2);
  });

  it('follows the daily goal as a target, not a ceiling', async () => {
    await saveSetting(opened.db, 'dailyMinutes', 90, morning);
    const today = await loadToday(opened.db, loader, morning);
    expect(today.goalMinutes).toBe(90);
    expect(today.mission.estimatedMinutes).toBe(90);
  });

  it('builds a short mission on request and replaces the stored one', async () => {
    await loadToday(opened.db, loader, morning);
    const short = await loadToday(opened.db, loader, morning, { asked: 'short' });
    expect(short.mission.dayType).toBe('short');
    expect(short.mission.estimatedMinutes).toBeLessThanOrEqual(15);
    const again = await loadToday(opened.db, loader, morning);
    expect(again.mission.dayType).toBe('short');
  });

  it('shifts to catch-up after two missed days and to evening late in the day', async () => {
    const streak: StreakState = {
      id: 'me',
      current: 3,
      longest: 3,
      freezes: 0,
      restDays: [],
      lastActiveDate: '2026-12-06',
      lastActiveAt: '2026-12-06T10:00:00Z',
      settledThrough: '2026-12-06',
    };
    await opened.db.streak.put(streak);
    expect((await loadToday(opened.db, loader, morning)).mission.dayType).toBe('catch-up');
    await opened.db.streak.clear();
    await opened.db.missions.clear();
    expect(
      (await loadToday(opened.db, loader, new Date('2026-12-10T21:00:00Z'))).mission.dayType,
    ).toBe('evening');
  });

  it('reports the minutes done today and the streak', async () => {
    await opened.db.activity.put({
      date: '2026-12-10',
      minutes: 12.5,
      input: 0,
      output: 0,
      language: 12.5,
      fluency: 0,
    });
    const today = await loadToday(opened.db, loader, morning);
    expect(today.minutesToday).toBe(12.5);
    expect(today.streak.current).toBe(0);
    expect(today.streak.status).toBe('none');
  });
});

describe('block progress', () => {
  it('marks lesson blocks done from what was really finished', async () => {
    const today = await loadToday(opened.db, loader, morning);
    const lessonBlock = today.mission.blocks.find((block) => block.kind === 'lesson');
    if (!lessonBlock || lessonBlock.payload.kind !== 'lesson') throw new Error('no lesson block');
    expect(lessonBlock.status).toBe('todo');
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: lessonBlock.payload.lessonIds,
      unlocked: true,
    });
    const after = await loadToday(opened.db, loader, morning);
    expect(after.mission.blocks.find((block) => block.id === lessonBlock.id)?.status).toBe('done');
    expect(missionFromRow(await opened.db.missions.get('2026-12-10'))?.blocks[0]?.status).toBe(
      'done',
    );
  });

  it('marks a review block done only when told, and keeps it done', async () => {
    await seedDue(6);
    const today = await loadToday(opened.db, loader, morning);
    const review = today.mission.blocks.find((block) => block.kind === 'review');
    if (!review) throw new Error('no review block');
    await markBlock(opened.db, today.date, review.id, 'done');
    const after = await loadToday(opened.db, loader, morning);
    expect(after.mission.blocks.find((block) => block.id === review.id)?.status).toBe('done');
  });

  it('moves on to the next lessons once the unit lessons are finished', async () => {
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: unit.lessons.slice(0, 3).map((lesson) => lesson.id),
      unlocked: true,
    });
    const today = await loadToday(opened.db, loader, morning);
    expect(today.next?.lessonId).toBe(unit.lessons[3]?.id);
  });
});

describe('the stored mission', () => {
  it('survives a round trip and rejects a damaged row', async () => {
    const today = await loadToday(opened.db, loader, morning);
    const row = missionToRow(today.mission);
    expect(missionFromRow(row)).toEqual(today.mission);
    expect(missionFromRow(undefined)).toBeNull();
    expect(missionFromRow({ ...row, blocks: [{ kind: 'lesson', status: 'weird' }] })).toBeNull();
  });

  it('hands the minutes of an empty warm-up to the lesson block', () => {
    const mission = {
      date: '2026-12-10',
      dayType: 'normal' as const,
      estimatedMinutes: 60,
      reasons: [],
      blocks: [
        {
          id: 'b1',
          kind: 'warmup' as const,
          strand: 'fluency' as const,
          minutes: 3,
          payload: { kind: 'warmup' as const, phraseId: null, cardIds: [] },
          status: 'todo' as const,
        },
        {
          id: 'b2',
          kind: 'lesson' as const,
          strand: 'language' as const,
          minutes: 57,
          payload: { kind: 'lesson' as const, lessonIds: ['l-a1-01-1'], newCards: 25 },
          status: 'todo' as const,
        },
      ],
    };
    const result = playable(mission);
    expect(result.blocks).toHaveLength(1);
    expect(result.blocks[0]?.minutes).toBe(60);
  });
});

const starter = z
  .array(resourceSchema)
  .parse(
    JSON.parse(
      readFileSync(
        join(process.cwd(), 'tests', 'fixtures', 'golden-content', 'resources', 'starter.json'),
        'utf8',
      ),
    ),
  );

const bank: Checkpoint = {
  level: 'A0',
  sections: [{ id: 'listening', titleAz: 'Dinləmə', exerciseIds: ['ex-a0-01-001'], minutes: 5 }],
  writingTask: 'ex-a0-01-002',
  speakingTasks: [],
  passRule: { overall: 0.7, perSection: 0.6 },
};

const richLoader: TodayLoader = {
  ...loader,
  resources: () => Promise.resolve(starter),
  checkpoint: (level) => Promise.resolve(level === 'A0' ? bank : null),
};

const a0Summary: UnitSummary = { ...summary, id: 'u-a0-01', level: 'A0', order: 1 };

const afterA0: TodayLoader = {
  ...richLoader,
  unitSummaries: () => Promise.resolve([a0Summary, summary]),
};

function kindsOf(today: TodayData): string[] {
  return today.mission.blocks.map((block) => block.kind);
}

function gameOf(today: TodayData): string | null {
  const payload = today.mission.blocks.find((block) => block.kind === 'game')?.payload;
  return payload?.kind === 'game' ? payload.gameId : null;
}

async function reach(lessons: number) {
  await opened.db.unitProgress.put({
    unitId: unit.id,
    lessonsDone: unit.lessons.slice(0, lessons).map((lesson) => lesson.id),
    unlocked: true,
  });
}

async function learnerAfterFirstDays(lessons = 6) {
  await reach(lessons);
  await seedDue(12);
  await opened.db.activity.put({
    date: '2026-12-09',
    minutes: 30,
    input: 5,
    output: 5,
    language: 15,
    fluency: 5,
  });
}

async function did(exerciseId: string, ts = '2026-12-10T09:00:00.000Z') {
  await opened.db.attempts.add({
    exerciseId,
    ts,
    correct: true,
    given: 'x',
    errorTags: [],
    ms: 1000,
    hintsUsed: 0,
    translationPeeks: 0,
  });
}

describe('the strands of a day', () => {
  it('keeps the very first day to the lessons', async () => {
    const today = await loadToday(opened.db, richLoader, morning);
    expect(kindsOf(today)).toEqual(['lesson']);
  });

  it('adds a phrase, listening, speaking and a game to the lessons once the first days are past', async () => {
    await learnerAfterFirstDays();
    const today = await loadToday(opened.db, richLoader, morning);
    const kinds = kindsOf(today);
    expect(kinds).toEqual(
      expect.arrayContaining(['warmup', 'review', 'lesson', 'input', 'output', 'game']),
    );
    expect(kinds.filter((kind) => kind === 'game')).toHaveLength(1);
    expect(today.mission.estimatedMinutes).toBe(60);
    const input = today.blocks.find((block) => block.kind === 'input');
    const output = today.blocks.find((block) => block.kind === 'output');
    const game = today.blocks.find((block) => block.kind === 'game');
    expect(input?.href).toMatch(/^\/(practice\/listen\/|lab\/read\/)/);
    expect(output?.href).toMatch(/^\/(practice\/speak\/|lab\/write\/)/);
    expect(game?.href).toBe(`/games/${gameOf(today) ?? ''}`);
  });

  it('is the same plan for the same date and varies the choices over the dates', async () => {
    await learnerAfterFirstDays();
    const first = await loadToday(opened.db, richLoader, morning);
    await opened.db.missions.clear();
    const again = await loadToday(opened.db, richLoader, morning);
    expect(again.mission).toEqual(first.mission);
    const seen = new Set<string>();
    for (let day = 11; day <= 25; day += 1) {
      const date = `2026-12-${String(day)}`;
      const planned = await loadToday(opened.db, richLoader, new Date(`${date}T08:00:00Z`));
      for (const block of planned.mission.blocks) {
        if (block.payload.kind === 'input') seen.add(block.payload.item.id);
        if (block.payload.kind === 'output') seen.add(block.payload.task.id);
      }
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('never plans the same game on two days in a row', async () => {
    await learnerAfterFirstDays();
    let before: string | null = null;
    for (let day = 10; day <= 20; day += 1) {
      const planned = await loadToday(
        opened.db,
        richLoader,
        new Date(`2026-12-${String(day)}T08:00:00Z`),
      );
      const game = gameOf(planned);
      expect(game).not.toBeNull();
      expect(game).not.toBe(before);
      before = game;
    }
  });

  it('offers a game only from what the learner already knows', async () => {
    await reach(6);
    await opened.db.activity.put({
      date: '2026-12-09',
      minutes: 30,
      input: 5,
      output: 5,
      language: 15,
      fluency: 5,
    });
    await seedDue(2);
    const today = await loadToday(opened.db, richLoader, morning);
    expect(kindsOf(today)).not.toContain('game');
  });

  it('opens a phrase of the day on the warm-up, taken from the phrases the learner met', async () => {
    await learnerAfterFirstDays();
    const today = await loadToday(opened.db, richLoader, morning);
    const payload = today.mission.blocks.find((block) => block.kind === 'warmup')?.payload;
    if (payload?.kind !== 'warmup') throw new Error('no warm-up');
    const chunk = [...golden.chunks.values()].find((entry) => entry.id === payload.phraseId);
    expect(chunk).toBeDefined();
    expect(payload.phrase).toEqual({ en: chunk?.text, az: chunk?.meaningAz });
    expect(chunk?.text).not.toMatch(/\.\.\.|…/);
  });

  it('shows no phrase before the learner has met any, and no warm-up without cards', async () => {
    await reach(1);
    await seedDue(6);
    await opened.db.activity.put({
      date: '2026-12-09',
      minutes: 30,
      input: 5,
      output: 5,
      language: 15,
      fluency: 5,
    });
    const today = await loadToday(opened.db, richLoader, morning);
    const warmup = today.mission.blocks.find((block) => block.kind === 'warmup');
    expect(warmup?.payload).toMatchObject({ kind: 'warmup', phraseId: null });
  });
});

describe('the light day', () => {
  it('is an ordinary day while the learner has not chosen a weekday, and the streak is left alone', async () => {
    await learnerAfterFirstDays();
    const today = await loadToday(opened.db, richLoader, morning);
    expect(today.mission.dayType).toBe('normal');
    expect(await opened.db.streak.get('me')).toBeUndefined();
  });

  it('turns the chosen weekday into a light day: no new lesson, a longer read, a reflection', async () => {
    await learnerAfterFirstDays();
    await saveSetting(opened.db, 'restWeekday', 4, morning);
    const today = await loadToday(opened.db, richLoader, morning);
    const kinds = kindsOf(today);
    expect(today.mission.dayType).toBe('weekly');
    expect(kinds).not.toContain('lesson');
    expect(kinds).toContain('reflection');
    const input = today.mission.blocks.find((block) => block.kind === 'input');
    expect(input?.payload).toMatchObject({
      kind: 'input',
      item: { id: 'st-a1-01', kind: 'story' },
    });
    expect(today.blocks.find((block) => block.kind === 'input')?.href).toBe('/lab/read/st-a1-01');
    expect(today.blocks.find((block) => block.kind === 'reflection')?.href).toBe('/stats');
    expect(today.mission.estimatedMinutes).toBe(60);
  });

  it('is not light on the other weekdays, and the light day keeps the streak when it is missed', async () => {
    await learnerAfterFirstDays();
    await saveSetting(opened.db, 'restWeekday', 5, morning);
    const today = await loadToday(opened.db, richLoader, morning);
    expect(today.mission.dayType).toBe('normal');
    expect((await opened.db.streak.get('me'))?.restDays).toEqual(['2026-12-11']);
    await loadToday(opened.db, richLoader, new Date('2026-12-12T08:00:00Z'));
    expect((await opened.db.streak.get('me'))?.restDays).toEqual(['2026-12-11', '2026-12-18']);
  });

  it('puts catch-up before the light day after missed days', async () => {
    await learnerAfterFirstDays();
    await saveSetting(opened.db, 'restWeekday', 4, morning);
    await opened.db.streak.put({
      id: 'me',
      current: 3,
      longest: 3,
      freezes: 0,
      restDays: [],
      lastActiveDate: '2026-12-06',
      lastActiveAt: '2026-12-06T10:00:00Z',
      settledThrough: '2026-12-06',
    });
    expect((await loadToday(opened.db, richLoader, morning)).mission.dayType).toBe('catch-up');
  });
});

describe('ticking the blocks from what the learner did', () => {
  const planned: Mission = {
    date: '2026-12-10',
    dayType: 'weekly',
    estimatedMinutes: 40,
    reasons: [],
    blocks: [
      {
        id: '2026-12-10-input-1',
        kind: 'input',
        strand: 'input',
        minutes: 8,
        status: 'todo',
        payload: {
          kind: 'input',
          item: { id: 'dl-a1-01-1', kind: 'dialogue', minutes: 6, done: false },
        },
      },
      {
        id: '2026-12-10-output-2',
        kind: 'output',
        strand: 'output',
        minutes: 6,
        status: 'todo',
        payload: {
          kind: 'output',
          task: { id: 'dl-a1-01-2', kind: 'roleplay', minutes: 6, done: false },
        },
      },
      {
        id: '2026-12-10-game-3',
        kind: 'game',
        strand: 'fluency',
        minutes: 5,
        status: 'todo',
        payload: { kind: 'game', gameId: 'speed' },
      },
      {
        id: '2026-12-10-checkpoint-4',
        kind: 'checkpoint',
        strand: 'language',
        minutes: 15,
        status: 'todo',
        payload: { kind: 'checkpoint', level: 'A0' },
      },
      {
        id: '2026-12-10-reflection-5',
        kind: 'reflection',
        strand: 'language',
        minutes: 2,
        status: 'todo',
        payload: { kind: 'reflection' },
      },
    ],
  };

  function statuses(today: TodayData): string[] {
    return today.blocks.map((block) => block.status);
  }

  beforeEach(async () => {
    await opened.db.missions.put(missionToRow(planned));
  });

  it('leaves every block open until something was done', async () => {
    await did('lab-episode-dl-a1-01-1-episode-k1', '2026-12-09T09:00:00.000Z');
    await opened.db.xpLedger.add({
      date: '2026-12-09',
      ts: '2026-12-09T09:00:00.000Z',
      source: 'game:speed:2026-12-09',
      amount: 5,
    });
    const today = await loadToday(opened.db, richLoader, morning);
    expect(statuses(today)).toEqual(['todo', 'todo', 'todo', 'todo', 'todo']);
  });

  it('ticks the dialogue, the role-play, the game, the reflection and the level check', async () => {
    await did('lab-episode-dl-a1-01-1-episode-k1');
    await did('lab-roleplay-dl-a1-01-2-roleplay-k2');
    await opened.db.xpLedger.add({
      date: '2026-12-10',
      ts: morning.toISOString(),
      source: 'game:speed:2026-12-10',
      amount: 5,
    });
    await opened.db.reflections.put({
      week: isoWeekKey('2026-12-10'),
      date: '2026-12-10',
      confidence: 4,
      focus: 'Speaking',
      updatedAt: morning.toISOString(),
    });
    await saveStamp(opened.db, 'A0', { date: '2026-12-10', score: 0.8, sections: {} }, morning);
    const today = await loadToday(opened.db, richLoader, morning);
    expect(statuses(today)).toEqual(['done', 'done', 'done', 'done', 'done']);
    expect(
      missionFromRow(await opened.db.missions.get('2026-12-10'))?.blocks.map(
        (block) => block.status,
      ),
    ).toEqual(['done', 'done', 'done', 'done', 'done']);
  });

  it('does not tick one dialogue for the work done on another', async () => {
    await did('lab-episode-dl-a1-01-2-episode-k1');
    await did('lab-roleplay-dl-a1-01-1-roleplay-k2');
    await opened.db.xpLedger.add({
      date: '2026-12-10',
      ts: morning.toISOString(),
      source: 'game:hunt:2026-12-10',
      amount: 5,
    });
    const today = await loadToday(opened.db, richLoader, morning);
    expect(statuses(today).slice(0, 3)).toEqual(['todo', 'todo', 'todo']);
  });

  it('keeps a block done once it was ticked, even by the old review route', async () => {
    await markBlock(opened.db, '2026-12-10', '2026-12-10-game-3', 'done');
    const today = await loadToday(opened.db, richLoader, morning);
    expect(statuses(today)[2]).toBe('done');
  });
});

describe('the level check', () => {
  async function finishedA0(daysAgo: number, lessons = 3) {
    await opened.db.unitProgress.put({
      unitId: 'u-a0-01',
      lessonsDone: ['l-a0-01-1'],
      unlocked: true,
      completedAt: new Date(morning.getTime() - daysAgo * 86_400_000).toISOString(),
    });
    await reach(lessons);
    await seedDue(12);
    await opened.db.activity.put({
      date: '2026-12-09',
      minutes: 30,
      input: 5,
      output: 5,
      language: 15,
      fluency: 5,
    });
  }

  it('is offered the day after the last unit of the level was finished, for the level that was finished', async () => {
    await finishedA0(1);
    const today = await loadToday(opened.db, afterA0, morning);
    const block = today.blocks.find((entry) => entry.kind === 'checkpoint');
    expect(block?.payload).toEqual({ kind: 'checkpoint', level: 'A0' });
    expect(block?.href).toBe('/checkpoint/a0');
    expect(today.mission.reasons.map((reason) => reason.code)).toContain('checkpoint');
  });

  it('stays quiet on an ordinary day long after the level was finished', async () => {
    await finishedA0(9);
    const today = await loadToday(opened.db, afterA0, morning);
    expect(kindsOf(today)).not.toContain('checkpoint');
  });

  it('returns on the light day, when the plan has room', async () => {
    await finishedA0(9);
    await saveSetting(opened.db, 'restWeekday', 4, morning);
    const today = await loadToday(opened.db, afterA0, morning);
    expect(kindsOf(today)).toContain('checkpoint');
  });

  it('is the next step when no lesson is waiting', async () => {
    await opened.db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: unit.lessons.map((lesson) => lesson.id),
      bossScore: 1,
      unlocked: true,
      completedAt: new Date(morning.getTime() - 9 * 86_400_000).toISOString(),
    });
    await opened.db.unitProgress.put({
      unitId: 'u-a0-01',
      lessonsDone: ['l-a0-01-1'],
      unlocked: true,
      completedAt: new Date(morning.getTime() - 20 * 86_400_000).toISOString(),
    });
    await seedDue(12);
    await opened.db.activity.put({
      date: '2026-12-09',
      minutes: 30,
      input: 5,
      output: 5,
      language: 15,
      fluency: 5,
    });
    const today = await loadToday(opened.db, afterA0, morning);
    expect(today.blocks.find((entry) => entry.kind === 'checkpoint')?.payload).toEqual({
      kind: 'checkpoint',
      level: 'A0',
    });
  });

  it('is not offered once the stamp exists, without a question bank, or on a short day', async () => {
    await finishedA0(1);
    expect(kindsOf(await loadToday(opened.db, afterA0, morning, { asked: 'short' }))).not.toContain(
      'checkpoint',
    );
    const withoutBank: TodayLoader = { ...afterA0, checkpoint: () => Promise.resolve(null) };
    await opened.db.missions.clear();
    expect(kindsOf(await loadToday(opened.db, withoutBank, morning))).not.toContain('checkpoint');
    await saveStamp(opened.db, 'A0', { date: '2026-12-08', score: 0.9, sections: {} }, morning);
    await opened.db.missions.clear();
    expect(kindsOf(await loadToday(opened.db, afterA0, morning))).not.toContain('checkpoint');
  });
});

describe('the side column', () => {
  it('continues the story of a unit whose reading lesson is done, until its questions are answered', async () => {
    await learnerAfterFirstDays(6);
    const today = await loadToday(opened.db, richLoader, morning);
    expect(today.side.story).toEqual({
      id: 'st-a1-01',
      titleAz: golden.story?.titleAz,
      titleEn: golden.story?.titleEn,
      episode: golden.story?.episode,
    });
    await opened.db.xpLedger.add({
      date: '2026-12-10',
      ts: morning.toISOString(),
      source: 'story:st-a1-01',
      amount: 15,
    });
    expect((await loadToday(opened.db, richLoader, morning)).side.story).toBeNull();
  });

  it('does not spoil a story whose reading lesson is still ahead', async () => {
    await reach(3);
    expect((await loadToday(opened.db, richLoader, morning)).side.story).toBeNull();
  });

  it('suggests one media pick for the level, the same all day, and nothing when there is none', async () => {
    const today = await loadToday(opened.db, richLoader, morning);
    const media = today.side.media;
    expect(starter.find((resource) => resource.id === media?.id)?.levels).toContain('A1');
    expect(media?.href).toMatch(/^https:\/\//);
    expect((await loadToday(opened.db, richLoader, morning)).side.media).toEqual(media);
    expect((await loadToday(opened.db, loader, morning)).side.media).toBeNull();
  });

  it('suggests media that fits the learner themes and falls back to the whole level without them', async () => {
    const base = starter[0] as (typeof starter)[number];
    const library = Array.from({ length: 12 }, (_, index) => ({
      ...base,
      id: `r-sample-${String(index)}`,
      levels: ['A1' as const],
      themes: index < 5 ? ['music' as const] : ['daily' as const],
    }));
    const themed: TodayLoader = { ...loader, resources: () => Promise.resolve(library) };
    const days = Array.from(
      { length: 12 },
      (_, index) => new Date(Date.UTC(2026, 11, 1 + index, 8)),
    );
    const picks = () =>
      Promise.all(days.map(async (day) => (await loadToday(opened.db, themed, day)).side.media));
    const indexOf = (media: { id: string } | null) => Number(media?.id.split('-').at(-1));

    expect((await picks()).some((media) => indexOf(media) >= 5)).toBe(true);

    await opened.db.profile.put({
      id: 'me',
      createdAt: morning.toISOString(),
      startLevel: 'A1',
      goals: [],
      interests: ['music'],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    const fitted = await picks();
    expect(fitted.every((media) => indexOf(media) < 5)).toBe(true);
    expect(new Set(fitted.map((media) => media?.id)).size).toBeGreaterThan(1);
  });

  it('forecasts the next level only once there is a pace to go by', async () => {
    expect((await loadToday(opened.db, richLoader, morning)).side.pace).toBeNull();
    for (let day = 3; day <= 9; day += 1) {
      await opened.db.activity.put({
        date: `2026-12-0${String(day)}`,
        minutes: 60,
        input: 15,
        output: 10,
        language: 25,
        fluency: 10,
      });
    }
    const pace = (await loadToday(opened.db, richLoader, morning)).side.pace;
    expect(pace?.next).toBe('A2');
    expect(pace?.date.slice(0, 4)).toMatch(/^20\d\d$/);
    expect(pace?.hoursLeft).toBeGreaterThan(0);
  });

  it('always has an idea for real English, fixed for the date', async () => {
    const first = (await loadToday(opened.db, richLoader, morning)).side.idea;
    expect(first?.key).toMatch(/^today\.real\./);
    expect((await loadToday(opened.db, richLoader, morning)).side.idea).toEqual(first);
  });

  it('survives a library that fails to load', async () => {
    const broken: TodayLoader = {
      ...richLoader,
      resources: () => Promise.reject(new Error('offline')),
      stories: () => Promise.reject(new Error('offline')),
    };
    await learnerAfterFirstDays(6);
    const today = await loadToday(opened.db, broken, morning);
    expect(today.side.media).toBeNull();
    expect(today.side.story).toBeNull();
    expect(today.mission.blocks.length).toBeGreaterThan(0);
  });
});
