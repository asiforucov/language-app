import { describe, expect, it } from 'vitest';
import type { ActivityRow, ReviewLogRow } from '@/data/schemas';
import {
  heatLevel,
  heatmap,
  hoursDone,
  hoursPerDay,
  levelForecast,
  RETENTION_MIN_SAMPLE,
  trueRetention,
  weeklyStrands,
  weekStart,
} from './stats';

function day(date: string, minutes: number, parts = [0, 0, 0, 0]): ActivityRow {
  const [input = 0, output = 0, language = 0, fluency = 0] = parts;
  return { date, minutes, input, output, language, fluency };
}

function log(ts: string, rating: ReviewLogRow['rating'], before: unknown): ReviewLogRow {
  return {
    cardId: 'w-door#1::recognition',
    ts,
    rating,
    exerciseType: 'mcq-meaning',
    ms: 1000,
    hintsUsed: 0,
    fsrsLog: before === undefined ? null : { state: before },
  };
}

describe('the activity heatmap', () => {
  it('maps minutes to five levels', () => {
    expect([0, 1, 9, 10, 29, 30, 59, 60, 200].map(heatLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('starts weeks on Monday and ends the last week with today', () => {
    expect(weekStart('2026-12-02')).toBe('2026-11-30');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekStart('2026-12-06')).toBe('2026-11-30');
    const weeks = heatmap([day('2026-12-02', 25)], '2026-12-02', 3);
    expect(weeks).toHaveLength(3);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0]?.[0]?.date).toBe('2026-11-16');
    const last = weeks[2] ?? [];
    expect(last[0]?.date).toBe('2026-11-30');
    expect(last[2]).toMatchObject({ date: '2026-12-02', minutes: 25, level: 2, future: false });
    expect(last[3]).toMatchObject({ date: '2026-12-03', minutes: 0, future: true });
  });

  it('ignores activity older than the window', () => {
    const weeks = heatmap([day('2020-01-01', 90)], '2026-12-02', 4);
    expect(weeks.flat().every((cell) => cell.minutes === 0)).toBe(true);
  });
});

describe('minutes per strand per week', () => {
  it('sums rows into Monday weeks, oldest first, and skips the future and the past', () => {
    const rows = [
      day('2026-11-23', 10, [5, 0, 5, 0]),
      day('2026-11-30', 20, [10, 5, 0, 5]),
      day('2026-12-02', 5, [0, 5, 0, 0]),
      day('2026-12-09', 30, [30, 0, 0, 0]),
      day('2020-01-01', 30, [30, 0, 0, 0]),
    ];
    const bars = weeklyStrands(rows, '2026-12-02', 3);
    expect(bars.map((bar) => bar.from)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30']);
    expect(bars[0]?.total).toBe(0);
    expect(bars[1]).toMatchObject({ total: 10, strands: { input: 5, language: 5 } });
    expect(bars[2]).toMatchObject({
      total: 25,
      strands: { input: 10, output: 10, language: 0, fluency: 5 },
    });
  });
});

describe('true retention', () => {
  const since = new Date('2026-11-01T00:00:00Z');

  it('counts only reviews of cards that were already learned, and Again as a miss', () => {
    const logs: ReviewLogRow[] = [];
    for (let index = 0; index < 18; index += 1) logs.push(log('2026-11-10T10:00:00Z', 3, 2));
    logs.push(log('2026-11-10T10:00:00Z', 1, 2), log('2026-11-10T10:00:00Z', 1, 3));
    logs.push(log('2026-11-10T10:00:00Z', 4, 0), log('2026-11-10T10:00:00Z', 4, 1));
    logs.push(log('2026-11-10T10:00:00Z', 4, undefined));
    const result = trueRetention(logs, since);
    expect(result.sample).toBe(20);
    expect(result.value).toBeCloseTo(0.9);
  });

  it('gives no number for a small sample and ignores reviews before the window', () => {
    const few = Array.from({ length: RETENTION_MIN_SAMPLE - 1 }, () =>
      log('2026-11-10T10:00:00Z', 3, 2),
    );
    expect(trueRetention(few, since)).toEqual({ value: null, sample: RETENTION_MIN_SAMPLE - 1 });
    const old = Array.from({ length: 30 }, () => log('2026-10-10T10:00:00Z', 3, 2));
    expect(trueRetention(old, since)).toEqual({ value: null, sample: 0 });
  });
});

describe('hours and the level forecast', () => {
  const rows = [day('2026-11-20', 60), day('2026-12-01', 30), day('2026-09-01', 120)];

  it('adds half of the logged immersion to the app time', () => {
    expect(hoursDone(rows, [])).toBeCloseTo(3.5);
    expect(hoursDone(rows, [{ date: '2026-12-01', minutes: 60 }])).toBeCloseTo(4);
  });

  it('measures the pace over the last 28 days only', () => {
    expect(hoursPerDay(rows, [], '2026-12-02')).toBeCloseTo(1.5 / 28);
    expect(hoursPerDay([], [], '2026-12-02')).toBe(0);
  });

  it('forecasts the date the next level is reached from the pace', () => {
    expect(levelForecast('A1', 70, 2, '2026-12-02')).toEqual({
      next: 'A2',
      hoursLeft: 30,
      date: '2026-12-17',
      slow: false,
    });
  });

  it('gives no date without a pace, and today when the hours are already done', () => {
    expect(levelForecast('A1', 10, 0, '2026-12-02')).toMatchObject({ next: 'A2', date: null });
    expect(levelForecast('A0', 40, 0, '2026-12-02')).toMatchObject({
      hoursLeft: 0,
      date: '2026-12-02',
    });
  });

  it('gives no date, and says the pace is slow, when the date is more than three years away', () => {
    expect(levelForecast('A1', 0, 0.05, '2026-12-02')).toMatchObject({
      next: 'A2',
      date: null,
      slow: true,
    });
    expect(levelForecast('A1', 0, 100 / 1095, '2026-12-02')).toMatchObject({ slow: false });
  });

  it('has no next level after C1', () => {
    expect(levelForecast('C1', 10, 1, '2026-12-02')).toMatchObject({ next: null, date: null });
  });
});
