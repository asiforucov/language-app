import { describe, expect, it } from 'vitest';
import { canSkipTest, lessonFraction, unitStatuses, type CourseUnit } from './unit-status';

const units: CourseUnit[] = [
  { id: 'u-a0-01', authored: true },
  { id: 'u-a0-02', authored: true },
  { id: 'u-a0-03', authored: true },
  { id: 'u-a0-04', authored: true },
  { id: 'u-a0-05', authored: false },
];

const done = { completedAt: '2026-12-01T10:00:00Z' };

function statuses(
  progress: Record<string, { completedAt?: string; unlocked?: boolean }>,
  start?: string,
) {
  return Object.fromEntries(unitStatuses(units, new Map(Object.entries(progress)), start));
}

describe('unit statuses', () => {
  it('opens the first unit and locks the rest for a new learner', () => {
    expect(statuses({})).toEqual({
      'u-a0-01': 'current',
      'u-a0-02': 'locked',
      'u-a0-03': 'locked',
      'u-a0-04': 'locked',
      'u-a0-05': 'planned',
    });
  });

  it('moves the current marker forward as units are completed', () => {
    expect(statuses({ 'u-a0-01': done, 'u-a0-02': done })).toMatchObject({
      'u-a0-01': 'done',
      'u-a0-02': 'done',
      'u-a0-03': 'current',
      'u-a0-04': 'locked',
    });
  });

  it('keeps a unit open once its lessons were started', () => {
    expect(statuses({ 'u-a0-03': { unlocked: true } })).toMatchObject({
      'u-a0-01': 'current',
      'u-a0-03': 'open',
      'u-a0-04': 'locked',
    });
  });

  it('treats a unit passed with the skip test as done and opens the one after it', () => {
    expect(statuses({ 'u-a0-03': done })).toMatchObject({
      'u-a0-01': 'current',
      'u-a0-02': 'locked',
      'u-a0-03': 'done',
      'u-a0-04': 'open',
    });
  });

  it('opens everything before the placement start unit without calling it done', () => {
    expect(statuses({}, 'u-a0-03')).toMatchObject({
      'u-a0-01': 'open',
      'u-a0-02': 'open',
      'u-a0-03': 'current',
      'u-a0-04': 'locked',
    });
  });

  it('never marks a unit that is not written yet as anything but planned', () => {
    expect(statuses({ 'u-a0-05': done })['u-a0-05']).toBe('planned');
  });
});

describe('skip test and progress', () => {
  it('offers the skip test for every unit that exists and is not done', () => {
    expect(['current', 'open', 'locked'].every((status) => canSkipTest(status as never))).toBe(
      true,
    );
    expect(canSkipTest('done')).toBe(false);
    expect(canSkipTest('planned')).toBe(false);
  });

  it('turns done lessons into a fraction', () => {
    expect(lessonFraction(['a', 'b', 'c'], 9)).toBeCloseTo(1 / 3);
    expect(lessonFraction(undefined, 9)).toBe(0);
    expect(lessonFraction(['a'], 0)).toBe(0);
    expect(lessonFraction(Array.from({ length: 12 }, String), 9)).toBe(1);
  });
});
