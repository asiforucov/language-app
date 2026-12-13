import { describe, expect, it } from 'vitest';
import {
  canRepair,
  emptyStreak,
  MAX_FREEZES,
  planRestDay,
  planWeeklyRest,
  recordActivity,
  recordFullMission,
  settle,
  streakStatus,
  type StreakState,
} from './streak';

const UTC = 'UTC';

function at(iso: string): Date {
  return new Date(`${iso}Z`);
}

function active(state: StreakState, iso: string, minutes = 12, timeZone = UTC): StreakState {
  return recordActivity(state, { now: at(iso), timeZone, minutes });
}

function run(days: number, start = '2026-11-01'): StreakState {
  let state = emptyStreak();
  for (let index = 0; index < days; index += 1) {
    const date = new Date(`${start}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    state = active(state, date.toISOString().slice(0, 19));
  }
  return state;
}

describe('counting a day', () => {
  it('needs ten minutes or a finished short mission', () => {
    expect(active(emptyStreak(), '2026-11-01T10:00:00', 9).current).toBe(0);
    expect(active(emptyStreak(), '2026-11-01T10:00:00', 10).current).toBe(1);
    const short = recordActivity(emptyStreak(), {
      now: at('2026-11-01T10:00:00'),
      timeZone: UTC,
      minutes: 3,
      shortMissionDone: true,
    });
    expect(short.current).toBe(1);
  });

  it('counts a day once however many times it is recorded', () => {
    const once = active(emptyStreak(), '2026-11-01T10:00:00');
    const twice = active(once, '2026-11-01T22:00:00', 30);
    expect(twice.current).toBe(1);
    expect(twice.longest).toBe(1);
  });

  it('grows on consecutive days and remembers the longest run', () => {
    expect(run(5).current).toBe(5);
    expect(run(5).longest).toBe(5);
  });

  it('ignores activity dated before the last counted day', () => {
    const state = run(3);
    const earlier = active(state, '2026-11-01T09:00:00');
    expect(earlier).toEqual(state);
  });
});

describe('freezes', () => {
  it('earns one freeze every seven days and keeps at most three', () => {
    expect(run(6).freezes).toBe(0);
    expect(run(7).freezes).toBe(1);
    expect(run(14).freezes).toBe(2);
    expect(run(21).freezes).toBe(MAX_FREEZES);
    expect(run(28).freezes).toBe(MAX_FREEZES);
  });

  it('uses a freeze automatically for a missed day and keeps the streak', () => {
    const state = run(7);
    const next = active(state, '2026-11-09T12:00:00');
    expect(next.current).toBe(8);
    expect(next.freezes).toBe(0);
    expect(next.frozenDays).toEqual(['2026-11-08']);
    expect(next.broken).toBeUndefined();
  });

  it('breaks on the second missed day when only one freeze exists', () => {
    const state = run(7);
    const next = active(state, '2026-11-10T12:00:00');
    expect(next.broken).toEqual({ value: 7, on: '2026-11-09', missions: 0 });
    expect(next.current).toBe(1);
    const settled = settle(state, at('2026-11-10T12:00:00'), UTC);
    expect(settled.current).toBe(0);
    expect(settled.broken).toEqual({ value: 7, on: '2026-11-09', missions: 0 });
  });

  it('breaks right away when there is no freeze', () => {
    const state = run(3);
    const settled = settle(state, at('2026-11-06T12:00:00'), UTC);
    expect(settled.current).toBe(0);
    expect(settled.broken).toEqual({ value: 3, on: '2026-11-04', missions: 0 });
    expect(settled.longest).toBe(3);
  });

  it('starts a new streak after a break', () => {
    const state = run(3);
    const next = active(state, '2026-11-08T12:00:00');
    expect(next.current).toBe(1);
    expect(next.longest).toBe(3);
  });
});

describe('rest days', () => {
  it('does not break the streak or spend a freeze', () => {
    const state = run(3);
    const planned = planRestDay(state, '2026-11-04', '2026-11-03');
    expect(planned.ok).toBe(true);
    if (!planned.ok) return;
    const next = active(planned.state, '2026-11-05T12:00:00');
    expect(next.current).toBe(4);
    expect(next.freezes).toBe(0);
    expect(next.frozenDays).toBeUndefined();
  });

  it('allows one planned rest day per ISO week, none in the past, and repeats are harmless', () => {
    const state = run(2);
    const first = planRestDay(state, '2026-11-04', '2026-11-03');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(planRestDay(first.state, '2026-11-06', '2026-11-03')).toEqual({
      ok: false,
      reason: 'week-used',
    });
    expect(planRestDay(first.state, '2026-11-02', '2026-11-03')).toEqual({
      ok: false,
      reason: 'past',
    });
    expect(planRestDay(first.state, '2026-11-04', '2026-11-03')).toEqual({
      ok: true,
      state: first.state,
    });
    const nextWeek = planRestDay(first.state, '2026-11-10', '2026-11-03');
    expect(nextWeek.ok).toBe(true);
    expect(nextWeek.ok && nextWeek.state.restDays).toEqual(['2026-11-04', '2026-11-10']);
    expect(planRestDay(state, '2026-11-03', '2026-11-03').ok).toBe(true);
  });
});

describe('a weekly rest weekday', () => {
  it('plans the next such day, once, and a new one each week', () => {
    const state = run(3);
    const first = planWeeklyRest(state, '2026-11-03', 0);
    expect(first.restDays).toEqual(['2026-11-08']);
    expect(planWeeklyRest(first, '2026-11-05', 0)).toBe(first);
    const later = planWeeklyRest(first, '2026-11-09', 0);
    expect(later.restDays).toEqual(['2026-11-08', '2026-11-15']);
  });

  it('plans today when today is the rest weekday and keeps the streak across the missed day', () => {
    const planned = planWeeklyRest(run(3), '2026-11-04', 3);
    expect(planned.restDays).toEqual(['2026-11-04']);
    const next = active(planned, '2026-11-05T12:00:00');
    expect(next.current).toBe(4);
    expect(next.freezes).toBe(0);
  });

  it('leaves the state alone when the week already has another rest day', () => {
    const state = planRestDay(run(2), '2026-11-04', '2026-11-03');
    if (!state.ok) throw new Error('could not plan');
    expect(planWeeklyRest(state.state, '2026-11-05', 5)).toBe(state.state);
  });
});

describe('repair', () => {
  function broken(): StreakState {
    return settle(run(4), at('2026-11-07T12:00:00'), UTC);
  }

  it('restores the old streak after two full missions within three days', () => {
    const afterOne = recordFullMission(broken(), at('2026-11-07T15:00:00'), UTC);
    expect(afterOne.broken?.missions).toBe(1);
    expect(afterOne.current).toBe(0);
    const afterTwo = recordFullMission(afterOne, at('2026-11-08T15:00:00'), UTC);
    expect(afterTwo.broken).toBeUndefined();
    expect(afterTwo.current).toBe(4);
    expect(afterTwo.lastRepairMonth).toBe('2026-11');
    expect(afterTwo.lastActiveDate).toBe('2026-11-08');
  });

  it('keeps a longer new streak instead of shrinking it', () => {
    let state = recordFullMission(broken(), at('2026-11-07T15:00:00'), UTC);
    state = active(state, '2026-11-07T16:00:00');
    state = active(state, '2026-11-08T12:00:00');
    expect(state.current).toBe(2);
    const restored = recordFullMission(state, at('2026-11-08T18:00:00'), UTC);
    expect(restored.current).toBe(4);
    expect(restored.longest).toBe(4);
  });

  it('expires after three days', () => {
    const late = recordFullMission(broken(), at('2026-11-12T10:00:00'), UTC);
    expect(late.broken).toBeUndefined();
    expect(late.current).toBe(0);
    expect(canRepair(broken(), at('2026-11-12T10:00:00'), UTC)).toBe(false);
  });

  it('works once per month', () => {
    const repaired = recordFullMission(
      recordFullMission(broken(), at('2026-11-07T15:00:00'), UTC),
      at('2026-11-08T15:00:00'),
      UTC,
    );
    const secondBreak = settle(
      { ...repaired, lastActiveDate: '2026-11-08' },
      at('2026-11-12T12:00:00'),
      UTC,
    );
    expect(secondBreak.broken).toBeDefined();
    const blocked = recordFullMission(secondBreak, at('2026-11-12T15:00:00'), UTC);
    expect(blocked.broken?.missions).toBe(0);
    expect(canRepair(secondBreak, at('2026-11-12T15:00:00'), UTC)).toBe(false);
  });

  it('does nothing when the streak is not broken', () => {
    const state = run(2);
    expect(recordFullMission(state, at('2026-11-03T12:00:00'), UTC)).toEqual(
      settle(state, at('2026-11-03T12:00:00'), UTC),
    );
    expect(canRepair(state, at('2026-11-03T12:00:00'), UTC)).toBe(false);
    expect(canRepair(broken(), at('2026-11-07T12:00:00'), UTC)).toBe(true);
  });
});

describe('time zones and boundaries', () => {
  const BAKU = 'Asia/Baku';
  const NEW_YORK = 'America/New_York';

  it('counts the local midnight boundary exactly', () => {
    let state = recordActivity(emptyStreak(), {
      now: at('2026-11-01T19:59:59'),
      timeZone: BAKU,
      minutes: 15,
    });
    state = recordActivity(state, { now: at('2026-11-01T20:00:00'), timeZone: BAKU, minutes: 15 });
    expect(state.current).toBe(2);
    expect(state.lastActiveDate).toBe('2026-11-02');
  });

  it('does not count a day twice when flying west on the same calendar date', () => {
    let state = recordActivity(emptyStreak(), {
      now: at('2026-11-30T19:30:00'),
      timeZone: BAKU,
      minutes: 15,
    });
    state = recordActivity(state, {
      now: at('2026-12-01T01:00:00'),
      timeZone: NEW_YORK,
      minutes: 15,
    });
    expect(state.lastActiveDate).toBe('2026-11-30');
    expect(state.current).toBe(1);
    state = recordActivity(state, {
      now: at('2026-12-01T16:00:00'),
      timeZone: NEW_YORK,
      minutes: 15,
    });
    expect(state.current).toBe(2);
  });

  it('ignores activity that lands on an earlier local date after travelling west', () => {
    const baku = recordActivity(emptyStreak(), {
      now: at('2026-12-01T21:00:00'),
      timeZone: BAKU,
      minutes: 15,
    });
    expect(baku.lastActiveDate).toBe('2026-12-02');
    const newYork = recordActivity(baku, {
      now: at('2026-12-02T02:00:00'),
      timeZone: NEW_YORK,
      minutes: 15,
    });
    expect(newYork).toEqual(baku);
  });

  it('does not break the streak when flying east skips a calendar day', () => {
    const start = recordActivity(
      recordActivity(emptyStreak(), { now: at('2026-11-30T12:00:00'), timeZone: UTC, minutes: 15 }),
      { now: at('2026-12-01T18:00:00'), timeZone: BAKU, minutes: 15 },
    );
    expect(start.current).toBe(2);
    const landed = recordActivity(start, {
      now: at('2026-12-02T12:00:00'),
      timeZone: 'Pacific/Auckland',
      minutes: 15,
    });
    expect(landed.lastActiveDate).toBe('2026-12-03');
    expect(landed.current).toBe(3);
    expect(landed.broken).toBeUndefined();
  });

  it('still breaks after a real two day absence', () => {
    const start = recordActivity(emptyStreak(), {
      now: at('2026-11-30T12:00:00'),
      timeZone: UTC,
      minutes: 15,
    });
    const later = recordActivity(start, {
      now: at('2026-12-03T12:00:00'),
      timeZone: UTC,
      minutes: 15,
    });
    expect(later.current).toBe(1);
  });

  it('keeps counting across the days that change length with daylight saving', () => {
    let state = emptyStreak();
    for (const iso of ['2026-03-28T12:00:00', '2026-03-29T12:00:00', '2026-03-30T12:00:00']) {
      state = recordActivity(state, { now: at(iso), timeZone: 'Europe/London', minutes: 20 });
    }
    expect(state.current).toBe(3);
    let autumn = emptyStreak();
    for (const iso of ['2026-10-24T12:00:00', '2026-10-25T12:00:00', '2026-10-26T12:00:00']) {
      autumn = recordActivity(autumn, { now: at(iso), timeZone: 'Europe/London', minutes: 20 });
    }
    expect(autumn.current).toBe(3);
  });
});

describe('status', () => {
  it('describes the streak calmly', () => {
    const now = at('2026-11-04T09:00:00');
    expect(streakStatus(emptyStreak(), now, UTC)).toBe('none');
    expect(streakStatus(run(3), at('2026-11-03T20:00:00'), UTC)).toBe('active');
    expect(streakStatus(run(3), now, UTC)).toBe('waiting');
    expect(streakStatus(run(3), at('2026-11-07T09:00:00'), UTC)).toBe('broken');
  });
});
