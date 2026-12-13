import { describe, expect, it } from 'vitest';
import type { UnitSummary } from '@/data/content-types';
import type { UnitBundle, UnitProgress } from '@/data/schemas';
import { goldenContext } from '@/test/golden';
import { courseOrder, currentUnit, lessonIsDone, unitStateOf } from './course-position';

function summary(id: string, level: string, order: number): UnitSummary {
  return {
    id,
    level,
    order,
    titleAz: id,
    titleEn: id,
    canDoAz: '',
    canDoEn: '',
    themes: [],
    estimatedMinutes: 240,
    wordCount: 20,
    chunkCount: 10,
    exerciseCount: 30,
    hasStory: true,
  };
}

const units = [
  summary('u-a1-01', 'A1', 1),
  summary('u-a0-02', 'A0', 2),
  summary('u-a0-01', 'A0', 1),
  summary('u-a1-02', 'A1', 2),
];

function progress(unitId: string, extra: Partial<UnitProgress> = {}): UnitProgress {
  return { unitId, lessonsDone: [], unlocked: true, ...extra };
}

describe('where the learner is in the course', () => {
  it('orders units by level and then by position', () => {
    expect(courseOrder(units).map((unit) => unit.id)).toEqual([
      'u-a0-01',
      'u-a0-02',
      'u-a1-01',
      'u-a1-02',
    ]);
  });

  it('starts at the first unit and moves on only when a unit is completed', () => {
    const none = new Map<string, UnitProgress>();
    expect(currentUnit(units, none)?.id).toBe('u-a0-01');
    const some = new Map([
      ['u-a0-01', progress('u-a0-01', { completedAt: '2026-12-01T10:00:00Z' })],
    ]);
    expect(currentUnit(units, some)?.id).toBe('u-a0-02');
    const half = new Map([['u-a0-01', progress('u-a0-01', { lessonsDone: ['l-a0-01-1'] })]]);
    expect(currentUnit(units, half)?.id).toBe('u-a0-01');
  });

  it('honours the start unit chosen at placement and skips what comes before it', () => {
    expect(currentUnit(units, new Map(), 'u-a1-01')?.id).toBe('u-a1-01');
    const done = new Map([
      ['u-a1-01', progress('u-a1-01', { completedAt: '2026-12-01T10:00:00Z' })],
    ]);
    expect(currentUnit(units, done, 'u-a1-01')?.id).toBe('u-a1-02');
  });

  it('returns nothing when every authored unit is complete', () => {
    const all = new Map(
      units.map((unit) => [unit.id, progress(unit.id, { completedAt: '2026-12-01T10:00:00Z' })]),
    );
    expect(currentUnit(units, all)).toBeNull();
  });
});

describe('what is left to do in a unit', () => {
  const unit: UnitBundle = goldenContext().unit;
  const first = unit.lessons[0];
  const boss = unit.lessons.find((lesson) => lesson.kind === 'boss');
  if (!first || !boss) throw new Error('golden unit is incomplete');

  it('lists lessons that are not done yet, in order, and marks the ones already started', () => {
    const state = unitStateOf(
      unit,
      progress(unit.id, { lessonsDone: [first.id] }),
      new Set([unit.lessons[1]?.id ?? '']),
    );
    expect(state.nextLessons.map((lesson) => lesson.id)).toEqual(
      unit.lessons.slice(1).map((lesson) => lesson.id),
    );
    expect(state.nextLessons[0]?.started).toBe(true);
    expect(state.nextLessons[1]?.started).toBe(false);
  });

  it('keeps the boss open until it is passed', () => {
    const bad = progress(unit.id, {
      lessonsDone: unit.lessons.map((lesson) => lesson.id),
      bossScore: 0.5,
    });
    expect(lessonIsDone(boss, bad)).toBe(false);
    expect(unitStateOf(unit, bad, new Set()).nextLessons.map((lesson) => lesson.id)).toEqual([
      boss.id,
    ]);
    const good = progress(unit.id, { lessonsDone: [boss.id], bossScore: 0.85 });
    expect(lessonIsDone(boss, good)).toBe(true);
  });
});
