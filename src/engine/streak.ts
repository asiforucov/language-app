import {
  addDays,
  dayDiff,
  isoWeekKey,
  localDateKey,
  monthKey,
  nextWeekday,
  type DateKey,
} from './dates';

export const MIN_DAY_MINUTES = 10;
export const FREEZE_EVERY = 7;
export const MAX_FREEZES = 3;
export const REPAIR_WINDOW_DAYS = 3;
export const REPAIR_MISSIONS = 2;
export const TRAVEL_GRACE_MS = 36 * 3_600_000;

export interface BrokenStreak {
  value: number;
  on: DateKey;
  missions: number;
}

export interface StreakState {
  id: 'me';
  current: number;
  longest: number;
  freezes: number;
  restDays: DateKey[];
  frozenDays?: DateKey[];
  lastActiveDate?: DateKey;
  lastActiveAt?: string;
  settledThrough?: DateKey;
  broken?: BrokenStreak;
  lastRepairMonth?: string;
}

export function emptyStreak(): StreakState {
  return { id: 'me', current: 0, longest: 0, freezes: 0, restDays: [] };
}

function withoutBroken(state: StreakState): StreakState {
  const { broken: _broken, ...rest } = state;
  return rest;
}

function covered(state: StreakState, day: DateKey): boolean {
  return state.restDays.includes(day);
}

export function settle(state: StreakState, now: Date, timeZone: string): StreakState {
  const today = localDateKey(now, timeZone);
  const last = state.lastActiveDate;
  if (last === undefined || state.current === 0)
    return { ...state, settledThrough: addDays(today, -1) };
  const from = addDays(
    state.settledThrough !== undefined && state.settledThrough > last ? state.settledThrough : last,
    1,
  );
  let next = { ...state };
  const gap = dayDiff(last, today);
  const traveller =
    gap === 2 &&
    state.lastActiveAt !== undefined &&
    now.getTime() - new Date(state.lastActiveAt).getTime() < TRAVEL_GRACE_MS;
  const end = traveller ? addDays(today, -2) : addDays(today, -1);
  for (let day = from; day <= end; day = addDays(day, 1)) {
    if (covered(next, day)) continue;
    if (next.freezes > 0) {
      next = { ...next, freezes: next.freezes - 1, frozenDays: [...(next.frozenDays ?? []), day] };
      continue;
    }
    return {
      ...next,
      current: 0,
      broken: { value: next.current, on: day, missions: 0 },
      settledThrough: addDays(today, -1),
    };
  }
  return { ...next, settledThrough: addDays(today, -1) };
}

export interface ActivityInput {
  now: Date;
  timeZone: string;
  minutes: number;
  shortMissionDone?: boolean;
}

export function recordActivity(state: StreakState, input: ActivityInput): StreakState {
  const today = localDateKey(input.now, input.timeZone);
  if (state.lastActiveDate !== undefined && today < state.lastActiveDate) return state;
  const settled = settle(state, input.now, input.timeZone);
  const counts = input.minutes >= MIN_DAY_MINUTES || input.shortMissionDone === true;
  if (!counts || settled.lastActiveDate === today) return settled;
  const current = settled.current + 1;
  const earned =
    current % FREEZE_EVERY === 0 ? Math.min(MAX_FREEZES, settled.freezes + 1) : settled.freezes;
  return {
    ...settled,
    current,
    longest: Math.max(settled.longest, current),
    freezes: earned,
    lastActiveDate: today,
    lastActiveAt: input.now.toISOString(),
    settledThrough: today,
  };
}

export type RestPlan =
  { ok: true; state: StreakState } | { ok: false; reason: 'past' | 'week-used' };

export function planRestDay(state: StreakState, day: DateKey, today: DateKey): RestPlan {
  if (day < today) return { ok: false, reason: 'past' };
  if (state.restDays.includes(day)) return { ok: true, state };
  const week = isoWeekKey(day);
  if (state.restDays.some((planned) => isoWeekKey(planned) === week))
    return { ok: false, reason: 'week-used' };
  return { ok: true, state: { ...state, restDays: [...state.restDays, day].sort() } };
}

export function planWeeklyRest(state: StreakState, today: DateKey, weekday: number): StreakState {
  const plan = planRestDay(state, nextWeekday(today, weekday), today);
  return plan.ok ? plan.state : state;
}

export function recordFullMission(state: StreakState, now: Date, timeZone: string): StreakState {
  const today = localDateKey(now, timeZone);
  const settled = settle(state, now, timeZone);
  const broken = settled.broken;
  if (!broken) return settled;
  if (dayDiff(broken.on, today) > REPAIR_WINDOW_DAYS) return withoutBroken(settled);
  if (settled.lastRepairMonth === monthKey(today)) return settled;
  const missions = broken.missions + 1;
  if (missions < REPAIR_MISSIONS) return { ...settled, broken: { ...broken, missions } };
  const restored = Math.max(settled.current, broken.value);
  return {
    ...withoutBroken(settled),
    current: restored,
    longest: Math.max(settled.longest, restored),
    lastRepairMonth: monthKey(today),
    lastActiveDate: today,
    lastActiveAt: now.toISOString(),
    settledThrough: today,
  };
}

export type StreakStatus = 'active' | 'waiting' | 'broken' | 'none';

export function streakStatus(state: StreakState, now: Date, timeZone: string): StreakStatus {
  const settled = settle(state, now, timeZone);
  if (settled.broken) return 'broken';
  if (settled.current === 0) return 'none';
  return settled.lastActiveDate === localDateKey(now, timeZone) ? 'active' : 'waiting';
}

export function canRepair(state: StreakState, now: Date, timeZone: string): boolean {
  const settled = settle(state, now, timeZone);
  const today = localDateKey(now, timeZone);
  return (
    settled.broken !== undefined &&
    dayDiff(settled.broken.on, today) <= REPAIR_WINDOW_DAYS &&
    settled.lastRepairMonth !== monthKey(today)
  );
}
