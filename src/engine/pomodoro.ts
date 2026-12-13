export const WORK_MS = 25 * 60_000;
export const BREAK_MS = 5 * 60_000;
export const IDLE_RESET_MS = 10 * 60_000;

export type PomodoroPhase = 'work' | 'break';

export interface PomodoroState {
  phase: PomodoroPhase;
  workedMs: number;
  breakStartedAt: number | null;
  leftAt: number | null;
}

export function initialPomodoro(): PomodoroState {
  return { phase: 'work', workedMs: 0, breakStartedAt: null, leftAt: null };
}

export function enterFocus(state: PomodoroState, now: number): PomodoroState {
  if (state.phase === 'break' && state.breakStartedAt !== null) {
    if (now - state.breakStartedAt >= BREAK_MS) return initialPomodoro();
    return { ...state, leftAt: null };
  }
  if (state.leftAt !== null && now - state.leftAt >= IDLE_RESET_MS) return initialPomodoro();
  return { ...state, leftAt: null };
}

export function leaveFocus(state: PomodoroState, now: number): PomodoroState {
  return { ...state, leftAt: now };
}

export function advancePomodoro(state: PomodoroState, deltaMs: number, now: number): PomodoroState {
  if (state.phase === 'break') return state;
  const workedMs = state.workedMs + Math.max(0, deltaMs);
  if (workedMs >= WORK_MS)
    return { ...state, phase: 'break', workedMs: WORK_MS, breakStartedAt: now };
  return { ...state, workedMs };
}

export function endBreak(): PomodoroState {
  return initialPomodoro();
}

export function workRemainingMs(state: PomodoroState): number {
  return Math.max(0, WORK_MS - state.workedMs);
}

export function breakRemainingMs(state: PomodoroState, now: number): number {
  if (state.phase !== 'break' || state.breakStartedAt === null) return BREAK_MS;
  return Math.max(0, BREAK_MS - (now - state.breakStartedAt));
}

export function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
