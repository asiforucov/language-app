export type XpEvent =
  | { kind: 'review'; correct: boolean }
  | { kind: 'step'; teaching: boolean; lessonId?: string }
  | { kind: 'lesson'; lessonId: string; accuracy: number }
  | { kind: 'story' }
  | { kind: 'roleplay' }
  | { kind: 'timed-talk'; fullSet?: boolean }
  | { kind: 'writing'; words: number }
  | { kind: 'game'; gameId: string; score: number }
  | { kind: 'boss'; firstTry: boolean }
  | { kind: 'checkpoint' }
  | { kind: 'immersion'; minutes: number }
  | { kind: 'mission' };

export interface XpContext {
  earnedToday: Readonly<Record<string, number>>;
  lessonsDoneLast24h: readonly string[];
  gameRoundsToday: Readonly<Record<string, number>>;
}

export type XpReason = 'normal' | 'capped' | 'diminished' | 'none';

export interface XpAward {
  amount: number;
  source: string;
  reason: XpReason;
}

export const REVIEW_XP_DAILY_CAP = 300;
export const IMMERSION_XP_DAILY_CAP = 30;
export const REPEAT_LESSON_FACTOR = 0.25;
export const GAME_ROUNDS_BEFORE_ZERO = 5;

export const EMPTY_XP_CONTEXT: XpContext = {
  earnedToday: {},
  lessonsDoneLast24h: [],
  gameRoundsToday: {},
};

function capped(amount: number, source: string, cap: number, ctx: XpContext): XpAward {
  const remaining = Math.max(0, cap - (ctx.earnedToday[source] ?? 0));
  if (remaining === 0) return { amount: 0, source, reason: 'none' };
  if (amount > remaining) return { amount: remaining, source, reason: 'capped' };
  return { amount, source, reason: 'normal' };
}

function writingBand(words: number): number {
  if (words >= 80) return 40;
  if (words >= 30) return 30;
  return 20;
}

export function awardXp(event: XpEvent, ctx: XpContext = EMPTY_XP_CONTEXT): XpAward {
  switch (event.kind) {
    case 'review':
      return capped(event.correct ? 1 : 0.5, 'review', REVIEW_XP_DAILY_CAP, ctx);
    case 'step': {
      const base = event.teaching ? 1 : 2;
      if (event.lessonId !== undefined && ctx.lessonsDoneLast24h.includes(event.lessonId)) {
        return { amount: base * REPEAT_LESSON_FACTOR, source: 'step', reason: 'diminished' };
      }
      return { amount: base, source: 'step', reason: 'normal' };
    }
    case 'lesson': {
      const base = 10 + (event.accuracy >= 0.9 ? 5 : 0);
      if (ctx.lessonsDoneLast24h.includes(event.lessonId)) {
        return { amount: base * REPEAT_LESSON_FACTOR, source: 'lesson', reason: 'diminished' };
      }
      return { amount: base, source: 'lesson', reason: 'normal' };
    }
    case 'story':
      return { amount: 15, source: 'story', reason: 'normal' };
    case 'roleplay':
      return { amount: 15, source: 'roleplay', reason: 'normal' };
    case 'timed-talk':
      return { amount: event.fullSet === true ? 20 : 15, source: 'timed-talk', reason: 'normal' };
    case 'writing':
      return { amount: writingBand(event.words), source: 'writing', reason: 'normal' };
    case 'game': {
      const rounds = ctx.gameRoundsToday[event.gameId] ?? 0;
      if (rounds >= GAME_ROUNDS_BEFORE_ZERO) return { amount: 0, source: 'game', reason: 'none' };
      const score = Math.min(1, Math.max(0, event.score));
      return { amount: Math.round(5 + 10 * score), source: 'game', reason: 'normal' };
    }
    case 'boss':
      return { amount: event.firstTry ? 75 : 50, source: 'boss', reason: 'normal' };
    case 'checkpoint':
      return { amount: 300, source: 'checkpoint', reason: 'normal' };
    case 'immersion':
      return capped(event.minutes * 0.5, 'immersion', IMMERSION_XP_DAILY_CAP, ctx);
    case 'mission':
      return { amount: 20, source: 'mission', reason: 'normal' };
  }
}

export function xpForLevel(level: number): number {
  return Math.round((100 * level ** 1.5) / 10) * 10;
}

export function levelFromXp(total: number): number {
  let level = 0;
  while (xpForLevel(level + 1) <= total) level += 1;
  return level;
}

export interface LevelProgress {
  level: number;
  into: number;
  needed: number;
  ratio: number;
}

export function levelProgress(total: number): LevelProgress {
  const level = levelFromXp(total);
  const floor = level === 0 ? 0 : xpForLevel(level);
  const ceiling = xpForLevel(level + 1);
  return {
    level,
    into: total - floor,
    needed: ceiling - floor,
    ratio: (total - floor) / (ceiling - floor),
  };
}

export const RANK_COUNT = 6;

export function rankIndex(level: number): number {
  return Math.min(RANK_COUNT - 1, Math.max(0, Math.floor((level - 1) / 5)));
}
