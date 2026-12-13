import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  dayDiff,
  isoWeekKey,
  localDateKey,
  localHour,
  monthKey,
  nextWeekday,
  weekdayOf,
} from './dates';

describe('local hour', () => {
  it('reads the hour in the learner time zone, with midnight as 0', () => {
    const instant = new Date('2026-11-30T21:30:00.000Z');
    expect(localHour(instant, 'UTC')).toBe(21);
    expect(localHour(instant, 'Asia/Baku')).toBe(1);
    expect(localHour(new Date('2026-11-30T20:00:00.000Z'), 'Asia/Baku')).toBe(0);
    expect(localHour(new Date('2026-11-30T23:59:00.000Z'), 'UTC')).toBe(23);
  });
});

describe('local date keys', () => {
  it('uses the learner time zone, not UTC', () => {
    const instant = new Date('2026-11-30T21:30:00.000Z');
    expect(localDateKey(instant, 'UTC')).toBe('2026-11-30');
    expect(localDateKey(instant, 'Asia/Baku')).toBe('2026-12-01');
    expect(localDateKey(instant, 'America/New_York')).toBe('2026-11-30');
  });

  it('handles the midnight boundary exactly', () => {
    expect(localDateKey(new Date('2026-11-30T19:59:59.999Z'), 'Asia/Baku')).toBe('2026-11-30');
    expect(localDateKey(new Date('2026-11-30T20:00:00.000Z'), 'Asia/Baku')).toBe('2026-12-01');
  });

  it('survives a daylight saving change without skipping or repeating a day', () => {
    const keys = new Set<string>();
    for (let hour = 0; hour < 72; hour += 1) {
      keys.add(localDateKey(Date.UTC(2026, 2, 28, 12 + hour), 'Europe/London'));
    }
    expect([...keys].sort()).toEqual(['2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31']);
    expect(localDateKey(new Date('2026-03-29T00:30:00.000Z'), 'Europe/London')).toBe('2026-03-29');
    expect(localDateKey(new Date('2026-03-29T23:30:00.000Z'), 'Europe/London')).toBe('2026-03-30');
  });
});

describe('date arithmetic', () => {
  it('adds and diffs days across month, year and leap boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(dayDiff('2026-11-30', '2026-12-03')).toBe(3);
    expect(dayDiff('2026-12-03', '2026-11-30')).toBe(-3);
  });

  it('lists every day between the extremes', () => {
    expect(daysBetween(['2026-11-30', '2026-12-02'])).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
    expect(daysBetween([])).toEqual([]);
    expect(daysBetween(['2026-11-30'])).toEqual(['2026-11-30']);
  });

  it('computes ISO weeks and month keys', () => {
    expect(isoWeekKey('2026-11-30')).toBe('2026-W49');
    expect(isoWeekKey('2026-12-06')).toBe('2026-W49');
    expect(isoWeekKey('2026-12-07')).toBe('2026-W50');
    expect(isoWeekKey('2027-01-01')).toBe('2026-W53');
    expect(isoWeekKey('2024-12-30')).toBe('2025-W01');
    expect(monthKey('2026-11-30')).toBe('2026-11');
  });
});

describe('weekdays', () => {
  it('numbers the days from Sunday as 0 to Saturday as 6', () => {
    expect(weekdayOf('2026-12-06')).toBe(0);
    expect(weekdayOf('2026-12-07')).toBe(1);
    expect(weekdayOf('2026-12-12')).toBe(6);
    expect(weekdayOf('2028-02-29')).toBe(2);
  });

  it('finds the next day with the wanted weekday, today included', () => {
    expect(nextWeekday('2026-12-10', 4)).toBe('2026-12-10');
    expect(nextWeekday('2026-12-10', 5)).toBe('2026-12-11');
    expect(nextWeekday('2026-12-10', 3)).toBe('2026-12-16');
    expect(nextWeekday('2026-12-30', 0)).toBe('2027-01-03');
  });
});
