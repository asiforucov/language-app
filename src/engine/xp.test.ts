import { describe, expect, it } from 'vitest';
import {
  awardXp,
  EMPTY_XP_CONTEXT,
  levelFromXp,
  levelProgress,
  rankIndex,
  xpForLevel,
  type XpContext,
} from './xp';

const ctx = (overrides: Partial<XpContext> = {}): XpContext => ({
  ...EMPTY_XP_CONTEXT,
  ...overrides,
});

describe('xp table', () => {
  it.each([
    [{ kind: 'review', correct: true } as const, 1],
    [{ kind: 'review', correct: false } as const, 0.5],
    [{ kind: 'step', teaching: true } as const, 1],
    [{ kind: 'step', teaching: false } as const, 2],
    [{ kind: 'lesson', lessonId: 'l-a1-01-1', accuracy: 0.8 } as const, 10],
    [{ kind: 'lesson', lessonId: 'l-a1-01-1', accuracy: 0.9 } as const, 15],
    [{ kind: 'story' } as const, 15],
    [{ kind: 'roleplay' } as const, 15],
    [{ kind: 'timed-talk' } as const, 15],
    [{ kind: 'timed-talk', fullSet: true } as const, 20],
    [{ kind: 'writing', words: 12 } as const, 20],
    [{ kind: 'writing', words: 45 } as const, 30],
    [{ kind: 'writing', words: 120 } as const, 40],
    [{ kind: 'boss', firstTry: false } as const, 50],
    [{ kind: 'boss', firstTry: true } as const, 75],
    [{ kind: 'checkpoint' } as const, 300],
    [{ kind: 'immersion', minutes: 10 } as const, 5],
    [{ kind: 'mission' } as const, 20],
  ])('%j is worth %d XP', (event, expected) => {
    const award = awardXp(event);
    expect(award.amount).toBe(expected);
    expect(award.reason).toBe('normal');
  });

  it('scales game XP from 5 to 15 by score', () => {
    expect(awardXp({ kind: 'game', gameId: 'speed', score: 0 }).amount).toBe(5);
    expect(awardXp({ kind: 'game', gameId: 'speed', score: 0.5 }).amount).toBe(10);
    expect(awardXp({ kind: 'game', gameId: 'speed', score: 1 }).amount).toBe(15);
    expect(awardXp({ kind: 'game', gameId: 'speed', score: 7 }).amount).toBe(15);
    expect(awardXp({ kind: 'game', gameId: 'speed', score: -2 }).amount).toBe(5);
  });
});

describe('anti grind rules', () => {
  it('caps review XP at 300 a day', () => {
    expect(
      awardXp({ kind: 'review', correct: true }, ctx({ earnedToday: { review: 299 } })),
    ).toEqual({ amount: 1, source: 'review', reason: 'normal' });
    expect(
      awardXp({ kind: 'review', correct: true }, ctx({ earnedToday: { review: 299.5 } })),
    ).toEqual({ amount: 0.5, source: 'review', reason: 'capped' });
    expect(
      awardXp({ kind: 'review', correct: true }, ctx({ earnedToday: { review: 300 } })),
    ).toEqual({ amount: 0, source: 'review', reason: 'none' });
  });

  it('caps immersion XP at 30 a day', () => {
    expect(awardXp({ kind: 'immersion', minutes: 100 }).amount).toBe(30);
    expect(awardXp({ kind: 'immersion', minutes: 100 }).reason).toBe('capped');
    expect(
      awardXp({ kind: 'immersion', minutes: 10 }, ctx({ earnedToday: { immersion: 30 } })).amount,
    ).toBe(0);
  });

  it('gives a quarter of the XP for repeating a lesson within 24 hours', () => {
    const repeat = ctx({ lessonsDoneLast24h: ['l-a1-01-1'] });
    expect(awardXp({ kind: 'lesson', lessonId: 'l-a1-01-1', accuracy: 0.95 }, repeat)).toEqual({
      amount: 3.75,
      source: 'lesson',
      reason: 'diminished',
    });
    expect(awardXp({ kind: 'step', teaching: false, lessonId: 'l-a1-01-1' }, repeat)).toEqual({
      amount: 0.5,
      source: 'step',
      reason: 'diminished',
    });
    expect(awardXp({ kind: 'lesson', lessonId: 'l-a1-01-2', accuracy: 0.5 }, repeat).reason).toBe(
      'normal',
    );
    expect(awardXp({ kind: 'step', teaching: true, lessonId: 'l-a1-01-2' }, repeat).reason).toBe(
      'normal',
    );
  });

  it('gives no XP for the same game after five rounds in a day', () => {
    expect(
      awardXp({ kind: 'game', gameId: 'speed', score: 1 }, ctx({ gameRoundsToday: { speed: 4 } }))
        .amount,
    ).toBe(15);
    expect(
      awardXp({ kind: 'game', gameId: 'speed', score: 1 }, ctx({ gameRoundsToday: { speed: 5 } })),
    ).toEqual({ amount: 0, source: 'game', reason: 'none' });
    expect(
      awardXp({ kind: 'game', gameId: 'other', score: 1 }, ctx({ gameRoundsToday: { speed: 9 } }))
        .amount,
    ).toBe(15);
  });
});

describe('levels and ranks', () => {
  it('uses 100 x n^1.5 rounded to ten', () => {
    expect(xpForLevel(1)).toBe(100);
    expect(xpForLevel(2)).toBe(280);
    expect(xpForLevel(4)).toBe(800);
    expect(xpForLevel(10)).toBe(3160);
  });

  it('finds the level for a total and the progress inside it', () => {
    expect(levelFromXp(0)).toBe(0);
    expect(levelFromXp(99)).toBe(0);
    expect(levelFromXp(100)).toBe(1);
    expect(levelFromXp(279)).toBe(1);
    expect(levelFromXp(280)).toBe(2);
    expect(levelProgress(50)).toEqual({ level: 0, into: 50, needed: 100, ratio: 0.5 });
    const mid = levelProgress(190);
    expect(mid.level).toBe(1);
    expect(mid.into).toBe(90);
    expect(mid.needed).toBe(180);
    expect(mid.ratio).toBeCloseTo(0.5, 10);
  });

  it('changes rank every five levels and stops at the last title', () => {
    expect(rankIndex(0)).toBe(0);
    expect(rankIndex(1)).toBe(0);
    expect(rankIndex(5)).toBe(0);
    expect(rankIndex(6)).toBe(1);
    expect(rankIndex(26)).toBe(5);
    expect(rankIndex(200)).toBe(5);
  });
});
