import { describe, expect, it } from 'vitest';
import {
  emptyProgress,
  isEarned,
  newlyEarned,
  parseRule,
  ruleProgress,
  type Progress,
} from './achievements';

function progress(patch: Partial<Progress>): Progress {
  return { ...emptyProgress(), ...patch };
}

describe('parsing rules from content', () => {
  it('accepts every well formed rule', () => {
    const rules: unknown[] = [
      { kind: 'lessons', count: 1 },
      { kind: 'units', count: 8 },
      { kind: 'stamp', level: 'A0' },
      { kind: 'words-known', count: 100 },
      { kind: 'streak', days: 7 },
      { kind: 'full-missions-in-month', count: 10 },
      { kind: 'answers', types: ['dictation'], count: 50 },
      { kind: 'perfect-boss' },
      { kind: 'review-accuracy', days: 7, min: 0.95, minAnswers: 50 },
      { kind: 'sound-pairs', sound: 'theta', count: 100 },
      { kind: 'game-answers', game: 'speed', count: 1000 },
      { kind: 'immersion-hours', hours: 10 },
      { kind: 'night-lesson' },
      { kind: 'writing-tasks', count: 10 },
    ];
    for (const rule of rules) expect(parseRule(rule), JSON.stringify(rule)).not.toBeNull();
  });

  it('rejects unknown kinds, missing numbers and bad values', () => {
    const bad: unknown[] = [
      null,
      'lessons',
      {},
      { kind: 'nothing' },
      { kind: 'lessons' },
      { kind: 'lessons', count: 0 },
      { kind: 'lessons', count: 1.5 },
      { kind: 'stamp', level: 'Z9' },
      { kind: 'answers', types: [], count: 5 },
      { kind: 'answers', types: ['no-such-type'], count: 5 },
      { kind: 'review-accuracy', days: 7, min: 1.5, minAnswers: 10 },
      { kind: 'sound-pairs', sound: 'Theta', count: 5 },
      { kind: 'streak', days: -3 },
    ];
    for (const rule of bad) expect(parseRule(rule), JSON.stringify(rule)).toBeNull();
  });
});

describe('earning an achievement', () => {
  it('counts lessons, units, words, writing and streak against the target', () => {
    const state = progress({
      lessons: 3,
      units: 1,
      wordsKnown: 120,
      writingTasks: 9,
      longestStreak: 7,
    });
    expect(isEarned({ kind: 'lessons', count: 1 }, state)).toBe(true);
    expect(isEarned({ kind: 'units', count: 2 }, state)).toBe(false);
    expect(isEarned({ kind: 'words-known', count: 100 }, state)).toBe(true);
    expect(isEarned({ kind: 'words-known', count: 500 }, state)).toBe(false);
    expect(isEarned({ kind: 'writing-tasks', count: 10 }, state)).toBe(false);
    expect(isEarned({ kind: 'streak', days: 7 }, state)).toBe(true);
    expect(ruleProgress({ kind: 'words-known', count: 500 }, state)).toEqual({
      value: 120,
      target: 500,
    });
  });

  it('adds up several exercise types and counts only the best month of missions', () => {
    const state = progress({
      answersByType: { dictation: 30, 'listen-type': 25 },
      fullMissionsByMonth: { '2026-11': 4, '2026-12': 10 },
    });
    expect(isEarned({ kind: 'answers', types: ['dictation'], count: 50 }, state)).toBe(false);
    expect(
      isEarned({ kind: 'answers', types: ['dictation', 'listen-type'], count: 50 }, state),
    ).toBe(true);
    expect(isEarned({ kind: 'full-missions-in-month', count: 10 }, state)).toBe(true);
    expect(ruleProgress({ kind: 'full-missions-in-month', count: 12 }, state).value).toBe(10);
  });

  it('needs enough answers and enough accuracy in the review window', () => {
    const rule = { kind: 'review-accuracy', days: 7, min: 0.95, minAnswers: 50 } as const;
    const window = (answers: number, correct: number) =>
      progress({
        reviewWindow: (days) => (days === 7 ? { answers, correct } : { answers: 0, correct: 0 }),
      });
    expect(isEarned(rule, window(60, 58))).toBe(true);
    expect(isEarned(rule, window(60, 50))).toBe(false);
    expect(isEarned(rule, window(20, 20))).toBe(false);
    expect(isEarned(rule, emptyProgress())).toBe(false);
  });

  it('handles stamps, bosses, night lessons, sounds, games and immersion', () => {
    const state = progress({
      stamps: new Set(['A0']),
      perfectBoss: true,
      nightLesson: true,
      soundPairs: { theta: 100 },
      gameAnswers: { speed: 999 },
      immersionHours: 10.5,
    });
    expect(isEarned({ kind: 'stamp', level: 'A0' }, state)).toBe(true);
    expect(isEarned({ kind: 'stamp', level: 'A1' }, state)).toBe(false);
    expect(isEarned({ kind: 'perfect-boss' }, state)).toBe(true);
    expect(isEarned({ kind: 'night-lesson' }, state)).toBe(true);
    expect(isEarned({ kind: 'sound-pairs', sound: 'theta', count: 100 }, state)).toBe(true);
    expect(isEarned({ kind: 'sound-pairs', sound: 'w', count: 100 }, state)).toBe(false);
    expect(isEarned({ kind: 'game-answers', game: 'speed', count: 1000 }, state)).toBe(false);
    expect(isEarned({ kind: 'immersion-hours', hours: 10 }, state)).toBe(true);
  });

  it('lists only what is new, skips earned ones and never earns a malformed rule', () => {
    const defs = [
      { id: 'first', rule: { kind: 'lessons', count: 1 } },
      { id: 'done', rule: { kind: 'lessons', count: 1 } },
      { id: 'far', rule: { kind: 'lessons', count: 50 } },
      { id: 'broken', rule: { kind: 'lessons' } },
    ];
    expect(newlyEarned(defs, progress({ lessons: 2 }), new Set(['done']))).toEqual(['first']);
  });
});
