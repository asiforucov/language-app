import { describe, expect, it } from 'vitest';
import {
  evaluateQuest,
  pickDailyQuests,
  pickWeeklyQuests,
  parseQuestRule,
  periodKeyFor,
  type ActivityEvent,
  type QuestDef,
} from './quests';

const DAY = { from: '2026-12-01', to: '2026-12-01' };
const WEEK = { from: '2026-11-30', to: '2026-12-06' };

const review = (correct: boolean, date = '2026-12-01'): ActivityEvent => ({
  type: 'review',
  correct,
  date,
});

describe('evaluateQuest', () => {
  it('counts game rounds and new words in the period', () => {
    const events: ActivityEvent[] = [
      { type: 'game', date: '2026-12-01' },
      { type: 'game', date: '2026-12-01' },
      { type: 'game', date: '2026-11-30' },
      { type: 'new-word', date: '2026-12-01' },
    ];
    expect(evaluateQuest({ rule: { kind: 'game-rounds', count: 3 } }, events, DAY)).toEqual({
      progress: 2,
      target: 3,
      done: false,
    });
    expect(evaluateQuest({ rule: { kind: 'game-rounds', count: 3 } }, events, WEEK).done).toBe(
      true,
    );
    expect(evaluateQuest({ rule: { kind: 'new-words', count: 1 } }, events, DAY).done).toBe(true);
  });

  it('counts reviews in the period and requires the accuracy', () => {
    const rule = { kind: 'reviews', count: 10, minAccuracy: 0.85 } as const;
    const good = [...Array.from({ length: 9 }, () => review(true)), review(false)];
    expect(evaluateQuest({ rule }, good, DAY)).toEqual({ progress: 10, target: 10, done: true });
    const sloppy = [
      ...Array.from({ length: 6 }, () => review(true)),
      ...Array.from({ length: 4 }, () => review(false)),
    ];
    expect(evaluateQuest({ rule }, sloppy, DAY)).toEqual({ progress: 10, target: 10, done: false });
    expect(evaluateQuest({ rule }, [review(true, '2026-11-30')], DAY)).toEqual({
      progress: 0,
      target: 10,
      done: false,
    });
    expect(
      evaluateQuest({ rule: { kind: 'reviews', count: 2 } }, [review(false), review(false)], DAY)
        .done,
    ).toBe(true);
  });

  it('caps progress at the target', () => {
    const events = Array.from({ length: 30 }, () => review(true));
    expect(evaluateQuest({ rule: { kind: 'reviews', count: 10 } }, events, DAY).progress).toBe(10);
  });

  it('counts lessons, bosses, talks and fix-it blocks', () => {
    const events: ActivityEvent[] = [
      { type: 'lesson', date: '2026-12-01' },
      { type: 'lesson', date: '2026-12-02' },
      { type: 'boss', passed: true, date: '2026-12-02' },
      { type: 'boss', passed: false, date: '2026-12-03' },
      { type: 'talk', date: '2026-12-03' },
      { type: 'fixit', date: '2026-12-04' },
    ];
    expect(evaluateQuest({ rule: { kind: 'lessons', count: 2 } }, events, WEEK).done).toBe(true);
    expect(evaluateQuest({ rule: { kind: 'bosses', count: 2 } }, events, WEEK)).toEqual({
      progress: 1,
      target: 2,
      done: false,
    });
    expect(evaluateQuest({ rule: { kind: 'talks', count: 1 } }, events, WEEK).done).toBe(true);
    expect(evaluateQuest({ rule: { kind: 'fixit', count: 1 } }, events, DAY).done).toBe(false);
  });

  it('sums chunks used in role plays and minutes of immersion', () => {
    const events: ActivityEvent[] = [
      { type: 'roleplay', chunks: 2, date: '2026-12-01' },
      { type: 'roleplay', chunks: 2, date: '2026-12-01' },
      { type: 'immersion', minutes: 25, date: '2026-12-02' },
      { type: 'immersion', minutes: 40, date: '2026-12-03' },
    ];
    expect(evaluateQuest({ rule: { kind: 'chunks-in-roleplay', count: 3 } }, events, DAY)).toEqual({
      progress: 3,
      target: 3,
      done: true,
    });
    expect(
      evaluateQuest({ rule: { kind: 'immersion-minutes', minutes: 60 } }, events, WEEK).done,
    ).toBe(true);
    expect(
      evaluateQuest({ rule: { kind: 'immersion-minutes', minutes: 90 } }, events, WEEK).progress,
    ).toBe(65);
  });

  it('counts dialogues in the other accent only', () => {
    const events: ActivityEvent[] = [
      { type: 'dialogue', otherAccent: false, date: '2026-12-01' },
      { type: 'dialogue', otherAccent: true, date: '2026-12-01' },
    ];
    expect(
      evaluateQuest({ rule: { kind: 'dialogue-other-accent', count: 1 } }, events, DAY).done,
    ).toBe(true);
    expect(
      evaluateQuest({ rule: { kind: 'dialogue-other-accent', count: 2 } }, events, DAY).done,
    ).toBe(false);
  });

  it('filters writing tasks by type when the rule names one', () => {
    const events: ActivityEvent[] = [
      { type: 'writing', task: 'email', date: '2026-12-01' },
      { type: 'writing', task: 'review', date: '2026-12-02' },
      { type: 'writing', date: '2026-12-03' },
    ];
    expect(evaluateQuest({ rule: { kind: 'writing', count: 3 } }, events, WEEK).done).toBe(true);
    expect(
      evaluateQuest({ rule: { kind: 'writing', count: 2, task: 'email' } }, events, WEEK),
    ).toEqual({ progress: 1, target: 2, done: false });
  });
});

describe('picking quests', () => {
  const pool: QuestDef[] = [
    {
      id: 'd-reviews',
      cadence: 'daily',
      rule: { kind: 'reviews', count: 50, minAccuracy: 0.85 },
      xp: 20,
      achievable: true,
    },
    { id: 'd-lesson', cadence: 'daily', rule: { kind: 'lessons', count: 1 }, xp: 15 },
    { id: 'd-roleplay', cadence: 'daily', rule: { kind: 'chunks-in-roleplay', count: 3 }, xp: 20 },
    { id: 'd-accent', cadence: 'daily', rule: { kind: 'dialogue-other-accent', count: 1 }, xp: 15 },
    {
      id: 'd-fixit',
      cadence: 'daily',
      rule: { kind: 'fixit', count: 1 },
      xp: 10,
      achievable: true,
    },
    {
      id: 'w-immersion',
      cadence: 'weekly',
      rule: { kind: 'immersion-minutes', minutes: 60 },
      xp: 40,
      freeze: true,
    },
    { id: 'w-bosses', cadence: 'weekly', rule: { kind: 'bosses', count: 2 }, xp: 60 },
    { id: 'w-writing', cadence: 'weekly', rule: { kind: 'writing', count: 3 }, xp: 50 },
  ];

  it('picks three daily quests, one of them always achievable, with different kinds', () => {
    for (const date of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) {
      const picked = pickDailyQuests(pool, date);
      expect(picked).toHaveLength(3);
      expect(picked.some((quest) => quest.achievable)).toBe(true);
      expect(new Set(picked.map((quest) => quest.rule.kind)).size).toBe(3);
      expect(picked.every((quest) => quest.cadence === 'daily')).toBe(true);
    }
  });

  it('is deterministic per date and varies across dates', () => {
    expect(pickDailyQuests(pool, '2026-12-01').map((quest) => quest.id)).toEqual(
      pickDailyQuests(pool, '2026-12-01').map((quest) => quest.id),
    );
    const variety = new Set(
      Array.from({ length: 10 }, (_, day) =>
        pickDailyQuests(pool, `2026-12-${String(day + 1).padStart(2, '0')}`)
          .map((quest) => quest.id)
          .join(),
      ),
    );
    expect(variety.size).toBeGreaterThan(1);
  });

  it('picks two weekly quests that stay the same for the whole week', () => {
    const monday = pickWeeklyQuests(pool, '2026-11-30').map((quest) => quest.id);
    expect(monday).toHaveLength(2);
    expect(pickWeeklyQuests(pool, '2026-12-06').map((quest) => quest.id)).toEqual(monday);
    expect(monday.every((id) => id.startsWith('w-'))).toBe(true);
  });

  it('fills up with repeated kinds only when it must and copes with small pools', () => {
    const small: QuestDef[] = [
      { id: 'a', cadence: 'daily', rule: { kind: 'lessons', count: 1 }, xp: 1 },
      { id: 'b', cadence: 'daily', rule: { kind: 'lessons', count: 2 }, xp: 1 },
    ];
    expect(
      pickDailyQuests(small, '2026-12-01')
        .map((quest) => quest.id)
        .sort(),
    ).toEqual(['a', 'b']);
    expect(pickDailyQuests([], '2026-12-01')).toEqual([]);
    expect(pickDailyQuests(pool, '2026-12-01', 1)).toHaveLength(1);
  });

  it('names the period key of a quest', () => {
    expect(periodKeyFor('daily', '2026-12-01')).toBe('2026-12-01');
    expect(periodKeyFor('weekly', '2026-12-01')).toBe('2026-W49');
  });
});

describe('parseQuestRule', () => {
  it('accepts every tracked and untracked kind with valid numbers', () => {
    const rules: unknown[] = [
      { kind: 'reviews', count: 50, minAccuracy: 0.85 },
      { kind: 'reviews', count: 20 },
      { kind: 'lessons', count: 1 },
      { kind: 'immersion-minutes', minutes: 60 },
      { kind: 'bosses', count: 2 },
      { kind: 'writing', count: 3 },
      { kind: 'writing', count: 1, task: 't-intro-email' },
      { kind: 'talks', count: 1 },
      { kind: 'game-rounds', count: 2 },
      { kind: 'new-words', count: 5 },
      { kind: 'fixit', count: 1 },
    ];
    for (const rule of rules) expect(parseQuestRule(rule), JSON.stringify(rule)).not.toBeNull();
  });

  it('rejects unknown kinds, missing and bad numbers', () => {
    const bad: unknown[] = [
      null,
      {},
      { kind: 'dance', count: 1 },
      { kind: 'reviews' },
      { kind: 'reviews', count: 10, minAccuracy: 2 },
      { kind: 'lessons', count: 0 },
      { kind: 'immersion-minutes', minutes: 1.5 },
      { kind: 'writing', count: 1, task: '' },
    ];
    for (const rule of bad) expect(parseQuestRule(rule), JSON.stringify(rule)).toBeNull();
  });
});
