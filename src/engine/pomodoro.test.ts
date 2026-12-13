import { describe, expect, it } from 'vitest';
import {
  advancePomodoro,
  BREAK_MS,
  breakRemainingMs,
  clock,
  endBreak,
  enterFocus,
  IDLE_RESET_MS,
  initialPomodoro,
  leaveFocus,
  WORK_MS,
  workRemainingMs,
} from './pomodoro';

describe('the pomodoro clock', () => {
  it('starts a sitting with no work done', () => {
    expect(initialPomodoro()).toEqual({
      phase: 'work',
      workedMs: 0,
      breakStartedAt: null,
      leftAt: null,
    });
    expect(workRemainingMs(initialPomodoro())).toBe(WORK_MS);
  });

  it('counts focus time and starts a break after twenty-five minutes', () => {
    let state = initialPomodoro();
    state = advancePomodoro(state, 10 * 60_000, 1);
    expect(state.phase).toBe('work');
    expect(workRemainingMs(state)).toBe(15 * 60_000);
    state = advancePomodoro(state, 15 * 60_000, 5000);
    expect(state).toMatchObject({ phase: 'break', workedMs: WORK_MS, breakStartedAt: 5000 });
    expect(workRemainingMs(state)).toBe(0);
  });

  it('does not count negative time and does not work during a break', () => {
    const working = advancePomodoro(initialPomodoro(), -500, 0);
    expect(working.workedMs).toBe(0);
    const onBreak = advancePomodoro(initialPomodoro(), WORK_MS, 0);
    expect(advancePomodoro(onBreak, 1000, 1000)).toBe(onBreak);
  });

  it('counts the break down and never goes below zero', () => {
    const onBreak = advancePomodoro(initialPomodoro(), WORK_MS, 1000);
    expect(breakRemainingMs(onBreak, 1000)).toBe(BREAK_MS);
    expect(breakRemainingMs(onBreak, 1000 + 60_000)).toBe(BREAK_MS - 60_000);
    expect(breakRemainingMs(onBreak, 1000 + BREAK_MS + 5000)).toBe(0);
    expect(breakRemainingMs(initialPomodoro(), 0)).toBe(BREAK_MS);
  });

  it('keeps the count when the learner steps out for a short while', () => {
    let state = advancePomodoro(initialPomodoro(), 8 * 60_000, 0);
    state = leaveFocus(state, 1000);
    expect(state.leftAt).toBe(1000);
    state = enterFocus(state, 1000 + IDLE_RESET_MS - 1);
    expect(state.workedMs).toBe(8 * 60_000);
    expect(state.leftAt).toBeNull();
  });

  it('starts a new sitting after a long absence', () => {
    let state = advancePomodoro(initialPomodoro(), 8 * 60_000, 0);
    state = leaveFocus(state, 1000);
    expect(enterFocus(state, 1000 + IDLE_RESET_MS)).toEqual(initialPomodoro());
  });

  it('ends a break that ran its course while the learner was away', () => {
    let state = advancePomodoro(initialPomodoro(), WORK_MS, 0);
    state = leaveFocus(state, 10);
    expect(enterFocus(state, BREAK_MS)).toEqual(initialPomodoro());
  });

  it('stays on break when the learner returns before it is over', () => {
    let state = advancePomodoro(initialPomodoro(), WORK_MS, 0);
    state = leaveFocus(state, 10);
    const back = enterFocus(state, 60_000);
    expect(back.phase).toBe('break');
    expect(back.leftAt).toBeNull();
  });

  it('lets the learner end a break early', () => {
    expect(endBreak()).toEqual(initialPomodoro());
  });

  it('writes minutes and seconds', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(61_000)).toBe('1:01');
    expect(clock(BREAK_MS)).toBe('5:00');
    expect(clock(59_001)).toBe('1:00');
  });
});
