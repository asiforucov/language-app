import { describe, expect, it } from 'vitest';
import {
  buildMission,
  CATCH_UP_SHARE_CAP,
  fitLessons,
  inferDayType,
  isFirstDay,
  MIN_BLOCK_MINUTES,
  REVIEW_SHARE_CAP,
  strandDeficits,
  STRAND_TARGETS,
  type CardSummary,
  type InputItem,
  type LessonRef,
  type Mission,
  type MissionInput,
  type OutputTask,
} from './session-builder';

function cards(count: number): CardSummary[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `w-w${index}#1::recognition`,
    itemId: `w-w${index}#1`,
    retrievability: 0.5 + (index % 50) / 100,
    overdueDays: index % 4,
  }));
}

const INPUTS: InputItem[] = [
  { id: 'st-a1-01', kind: 'story', minutes: 10, done: false },
  { id: 'dl-a1-01-1', kind: 'dialogue', minutes: 6, done: false },
  { id: 'rd-a1-x', kind: 'reading', minutes: 8, done: false },
];

const OUTPUTS: OutputTask[] = [
  { id: 'ex-a1-01-033', kind: 'timed-talk', minutes: 5, done: false },
  { id: 'ex-a1-01-034', kind: 'writing', minutes: 8, done: false },
];

function base(patch: Partial<MissionInput> = {}): MissionInput {
  return {
    date: '2026-12-01',
    goalMinutes: 60,
    level: 'A1',
    dayType: 'normal',
    strandHistory7d: { input: 100, output: 60, language: 180, fluency: 60 },
    dueCards: cards(62),
    reviewBatch: 150,
    newCardBudget: 12,
    unit: {
      unitId: 'u-a1-02',
      levelCheckpointDue: false,
      nextLessons: [
        { id: 'l-a1-02-2', unitId: 'u-a1-02', kind: 'words', minutes: 25, started: false },
        { id: 'l-a1-02-3', unitId: 'u-a1-02', kind: 'grammar', minutes: 30, started: false },
      ],
    },
    errorStats7d: {},
    inputQueue: INPUTS,
    outputQueue: OUTPUTS,
    available: { game: true, fixit: true, checkpoint: true },
    ...patch,
  };
}

function minutesOf(mission: Mission, kind: string): number {
  return mission.blocks.find((block) => block.kind === kind)?.minutes ?? 0;
}

describe('goal adherence', () => {
  for (const goal of [30, 45, 60, 90]) {
    it(`matches a ${goal} minute goal`, () => {
      const mission = buildMission(base({ goalMinutes: goal }));
      expect(mission.estimatedMinutes).toBeGreaterThanOrEqual(goal * 0.9);
      expect(mission.estimatedMinutes).toBeLessThanOrEqual(goal * 1.1);
      expect(mission.estimatedMinutes).toBe(goal);
    });
  }

  it('gives every block at least two minutes and keeps the order of a day', () => {
    const mission = buildMission(base({ goalMinutes: 30 }));
    for (const block of mission.blocks)
      expect(block.minutes).toBeGreaterThanOrEqual(MIN_BLOCK_MINUTES);
    const kinds = mission.blocks.map((block) => block.kind);
    expect(kinds[0]).toBe('warmup');
    expect(kinds.indexOf('review')).toBeLessThan(kinds.indexOf('lesson'));
    expect(kinds.indexOf('lesson')).toBeLessThan(kinds.indexOf('input'));
  });

  it('tags every block with a strand and starts every block as todo', () => {
    const mission = buildMission(base());
    for (const block of mission.blocks) {
      expect(['input', 'output', 'language', 'fluency']).toContain(block.strand);
      expect(block.status).toBe('todo');
    }
    expect(new Set(mission.blocks.map((block) => block.id)).size).toBe(mission.blocks.length);
  });
});

describe('review', () => {
  it('is bounded by 30 percent of the goal and says so', () => {
    const mission = buildMission(base({ dueCards: cards(900), reviewBatch: 900 }));
    expect(minutesOf(mission, 'review')).toBeLessThanOrEqual(Math.ceil(60 * REVIEW_SHARE_CAP));
    expect(mission.reasons.some((reason) => reason.code === 'review-capped')).toBe(true);
  });

  it('uses the learner pace to size the block', () => {
    const slow = buildMission(
      base({
        pace: {
          reviewCardSec: 20,
          exerciseSec: 20,
          introSec: 25,
          storyPageSec: 60,
          gameRoundSec: 90,
        },
      }),
    );
    const fast = buildMission(
      base({
        pace: {
          reviewCardSec: 4,
          exerciseSec: 20,
          introSec: 25,
          storyPageSec: 60,
          gameRoundSec: 90,
        },
      }),
    );
    expect(minutesOf(slow, 'review')).toBeGreaterThan(minutesOf(fast, 'review'));
  });

  it('puts the weakest cards first, keeps the easiest for the warm-up and never repeats a card', () => {
    const mission = buildMission(base());
    const review = mission.blocks.find((block) => block.payload.kind === 'review')?.payload;
    const warmup = mission.blocks.find((block) => block.payload.kind === 'warmup')?.payload;
    if (review?.kind !== 'review' || warmup?.kind !== 'warmup') throw new Error('missing blocks');
    expect(warmup.cardIds).toHaveLength(5);
    expect(review.cardIds.some((id) => warmup.cardIds.includes(id))).toBe(false);
    const byId = new Map(base().dueCards.map((card) => [card.id, card.retrievability]));
    const first = byId.get(review.cardIds[0] ?? '') ?? 1;
    const last = byId.get(review.cardIds.at(-1) ?? '') ?? 0;
    expect(first).toBeLessThanOrEqual(last);
  });

  it('is left out with a calm reason when nothing is due, and the day still adds up', () => {
    const mission = buildMission(base({ dueCards: [] }));
    expect(mission.blocks.some((block) => block.kind === 'review')).toBe(false);
    expect(mission.reasons.map((reason) => reason.code)).toContain('no-review');
    expect(mission.estimatedMinutes).toBe(60);
  });
});

describe('catch-up after missed days', () => {
  it('spreads the backlog: at most one and a half times the normal cap, at most 45 percent of the time', () => {
    const due = cards(600);
    const mission = buildMission(base({ dayType: 'catch-up', dueCards: due, reviewBatch: 100 }));
    const review = mission.blocks.find((block) => block.payload.kind === 'review');
    if (review?.payload.kind !== 'review') throw new Error('no review block');
    expect(review.payload.cardIds.length).toBeLessThanOrEqual(150);
    expect(review.minutes).toBeLessThanOrEqual(Math.ceil(60 * CATCH_UP_SHARE_CAP));
    expect(mission.reasons.map((reason) => reason.code)).toContain('catch-up');
  });

  it('never loads more cards than the normal day would on a normal day', () => {
    const mission = buildMission(base({ dueCards: cards(600), reviewBatch: 100 }));
    const review = mission.blocks.find((block) => block.payload.kind === 'review');
    if (review?.payload.kind !== 'review') throw new Error('no review block');
    expect(review.payload.cardIds.length).toBeLessThanOrEqual(100);
  });
});

describe('day types', () => {
  it('evening halves the new lesson and gives the time to review and input', () => {
    const normal = buildMission(base());
    const evening = buildMission(base({ dayType: 'evening' }));
    expect(minutesOf(evening, 'lesson')).toBeLessThan(minutesOf(normal, 'lesson'));
    expect(minutesOf(evening, 'input')).toBeGreaterThan(minutesOf(normal, 'input'));
    expect(evening.estimatedMinutes).toBe(60);
    expect(evening.reasons.map((reason) => reason.code)).toContain('evening');
  });

  it('short days are 12 minutes: warm-up, a little review and one micro lesson', () => {
    const mission = buildMission(base({ dayType: 'short', goalMinutes: 90 }));
    expect(mission.estimatedMinutes).toBe(12);
    expect(mission.blocks.map((block) => block.kind)).toEqual(['warmup', 'review', 'lesson']);
    const lesson = mission.blocks.find((block) => block.payload.kind === 'lesson');
    if (lesson?.payload.kind !== 'lesson') throw new Error('no lesson');
    expect(lesson.payload.lessonIds).toHaveLength(1);
  });

  it('a short day without lessons falls back to a game and without a game extends the review', () => {
    const noLessons = base({ dayType: 'short', unit: null });
    expect(buildMission(noLessons).blocks.map((block) => block.kind)).toEqual([
      'warmup',
      'review',
      'game',
    ]);
    const bare = buildMission({ ...noLessons, available: { game: false } });
    expect(bare.estimatedMinutes).toBe(12);
    expect(bare.blocks.map((block) => block.kind)).toEqual(['warmup', 'review']);
  });

  it('weekly days have no new lesson, a reflection, and the boss when it is ready', () => {
    const ready = base({
      dayType: 'weekly',
      unit: {
        unitId: 'u-a1-02',
        levelCheckpointDue: false,
        nextLessons: [
          { id: 'l-a1-02-9', unitId: 'u-a1-02', kind: 'boss', minutes: 20, started: false },
        ],
      },
    });
    const mission = buildMission(ready);
    const kinds = mission.blocks.map((block) => block.kind);
    expect(kinds).toContain('boss');
    expect(kinds).toContain('reflection');
    expect(kinds).not.toContain('lesson');
    expect(mission.estimatedMinutes).toBe(60);
    const lighter = buildMission(base({ dayType: 'weekly' }));
    expect(lighter.blocks.map((block) => block.kind)).not.toContain('lesson');
    expect(minutesOf(lighter, 'input')).toBeGreaterThan(minutesOf(buildMission(base()), 'input'));
  });

  it('the boss replaces the lesson on any day it is next', () => {
    const mission = buildMission(
      base({
        unit: {
          unitId: 'u-a1-02',
          levelCheckpointDue: false,
          nextLessons: [
            { id: 'l-a1-02-9', unitId: 'u-a1-02', kind: 'boss', minutes: 20, started: false },
          ],
        },
      }),
    );
    const kinds = mission.blocks.map((block) => block.kind);
    expect(kinds).toContain('boss');
    expect(kinds).not.toContain('lesson');
  });
});

describe('balance and variety', () => {
  it('gives more time to the strand that fell behind', () => {
    const balanced = buildMission(base());
    const noOutput = buildMission(
      base({ strandHistory7d: { input: 100, output: 0, language: 200, fluency: 60 } }),
    );
    expect(minutesOf(noOutput, 'output')).toBeGreaterThan(minutesOf(balanced, 'output'));
    expect(noOutput.reasons.map((reason) => reason.code)).toContain('strand-boost');
    expect(noOutput.estimatedMinutes).toBe(60);
  });

  it('computes the deficit against the level targets', () => {
    const deficits = strandDeficits(STRAND_TARGETS.A1, {
      input: 25,
      output: 0,
      language: 60,
      fluency: 15,
    });
    expect(deficits.output).toBeCloseTo(0.15);
    expect(deficits.language).toBe(0);
    expect(
      strandDeficits(STRAND_TARGETS.A1, { input: 0, output: 0, language: 0, fluency: 0 }).input,
    ).toBe(0);
  });

  it('adds a fix-it block only from five errors of one tag, and says which tag', () => {
    expect(
      buildMission(base({ errorStats7d: { article: 4 } })).blocks.some(
        (block) => block.kind === 'fixit',
      ),
    ).toBe(false);
    const mission = buildMission(base({ errorStats7d: { article: 5, plural: 7 } }));
    const fixit = mission.blocks.find((block) => block.payload.kind === 'fixit');
    expect(fixit?.payload).toMatchObject({ kind: 'fixit', tag: 'plural', count: 7 });
    expect(mission.reasons.map((reason) => reason.code)).toContain('fixit');
  });

  it('skips features that are not built yet', () => {
    const mission = buildMission(base({ available: {}, errorStats7d: { article: 9 } }));
    const kinds = mission.blocks.map((block) => block.kind);
    expect(kinds).not.toContain('game');
    expect(kinds).not.toContain('fixit');
    expect(mission.estimatedMinutes).toBe(60);
  });

  it('has at most one game and prefers a listening item as the input of the day', () => {
    const mission = buildMission(base());
    expect(mission.blocks.filter((block) => block.kind === 'game')).toHaveLength(1);
    const input = mission.blocks.find((block) => block.payload.kind === 'input');
    if (input?.payload.kind !== 'input') throw new Error('no input');
    expect(['dialogue', 'listening']).toContain(input.payload.item.kind);
  });

  it('has an output block every day from A1 and rotates between tasks', () => {
    const chosen = new Set<string>();
    for (let day = 1; day <= 12; day += 1) {
      const mission = buildMission(base({ date: `2026-12-${String(day).padStart(2, '0')}` }));
      const output = mission.blocks.find((block) => block.payload.kind === 'output');
      if (output?.payload.kind !== 'output') throw new Error('no output');
      chosen.add(output.payload.task.id);
    }
    expect(chosen.size).toBe(2);
  });

  it('skips finished input and output items', () => {
    const mission = buildMission(
      base({
        inputQueue: INPUTS.map((item) => ({ ...item, done: true })),
        outputQueue: OUTPUTS.map((task) => ({ ...task, done: true })),
      }),
    );
    const kinds = mission.blocks.map((block) => block.kind);
    expect(kinds).not.toContain('input');
    expect(kinds).not.toContain('output');
    expect(mission.estimatedMinutes).toBe(60);
  });
});

describe('special days', () => {
  it('is the same mission for the same inputs and may differ by date', () => {
    expect(buildMission(base())).toEqual(buildMission(base()));
    const items = Array.from({ length: 20 }, (_, index) => ({
      id: `dl-${index}`,
      kind: 'dialogue' as const,
      minutes: 6,
      done: false,
    }));
    const picks = new Set(
      Array.from({ length: 10 }, (_, day) => {
        const mission = buildMission(
          base({ date: `2026-12-${String(day + 1).padStart(2, '0')}`, inputQueue: items }),
        );
        const input = mission.blocks.find((block) => block.payload.kind === 'input');
        return input?.payload.kind === 'input' ? input.payload.item.id : '';
      }),
    );
    expect(picks.size).toBeGreaterThan(1);
  });

  it('works on the very first day with no history and no cards', () => {
    const mission = buildMission(
      base({
        strandHistory7d: { input: 0, output: 0, language: 0, fluency: 0 },
        dueCards: [],
        level: 'A0',
        outputQueue: [],
      }),
    );
    expect(mission.blocks[0]?.kind).toBe('warmup');
    expect(mission.blocks.some((block) => block.kind === 'lesson')).toBe(true);
    expect(mission.reasons.map((reason) => reason.code)).toContain('first-day');
    expect(mission.estimatedMinutes).toBe(60);
  });

  it('has meaningful content when the unit is finished and nothing is due', () => {
    const mission = buildMission(base({ unit: null, dueCards: [] }));
    expect(mission.blocks.length).toBeGreaterThanOrEqual(3);
    expect(mission.estimatedMinutes).toBe(60);
  });

  it('adds the level checkpoint at the end of a level', () => {
    const mission = buildMission(
      base({ unit: { unitId: 'u-a1-20', levelCheckpointDue: true, nextLessons: [] } }),
    );
    expect(mission.blocks.map((block) => block.kind)).toContain('checkpoint');
    expect(mission.reasons.map((reason) => reason.code)).toContain('checkpoint');
  });

  it('resumes a half finished lesson before anything new', () => {
    const mission = buildMission(
      base({
        unit: {
          unitId: 'u-a1-02',
          levelCheckpointDue: false,
          nextLessons: [
            { id: 'l-a1-02-3', unitId: 'u-a1-02', kind: 'grammar', minutes: 30, started: true },
          ],
        },
      }),
    );
    expect(mission.reasons.map((reason) => reason.code)).toContain('resume-lesson');
    const lesson = mission.blocks.find((block) => block.payload.kind === 'lesson');
    expect(lesson?.payload).toMatchObject({ lessonIds: ['l-a1-02-3'] });
  });
});

describe('inferDayType', () => {
  const normal = { hour: 10, eveningHour: 23, weekday: 2, restWeekday: 6, missedDays: 0 };
  it('chooses the day type from the clock, the weekday and missed days', () => {
    expect(inferDayType(normal)).toBe('normal');
    expect(inferDayType({ ...normal, hour: 23 })).toBe('evening');
    expect(inferDayType({ ...normal, weekday: 6 })).toBe('weekly');
    expect(inferDayType({ ...normal, missedDays: 2 })).toBe('catch-up');
    expect(inferDayType({ ...normal, missedDays: 1 })).toBe('normal');
    expect(inferDayType({ ...normal, asked: 'short', missedDays: 3 })).toBe('short');
  });
});

describe('fitting lessons to the minutes of the lesson block', () => {
  const lessons: LessonRef[] = [10, 25, 30, 30, 20].map((minutes, index) => ({
    id: `l-a0-01-${index + 1}`,
    unitId: 'u-a0-01',
    kind: 'words',
    minutes,
    started: false,
  }));

  it('takes lessons in order while they roughly fit', () => {
    expect(fitLessons(lessons, 60).map((lesson) => lesson.id)).toEqual([
      'l-a0-01-1',
      'l-a0-01-2',
      'l-a0-01-3',
    ]);
    expect(fitLessons(lessons, 30).map((lesson) => lesson.id)).toEqual(['l-a0-01-1', 'l-a0-01-2']);
  });

  it('always takes the first lesson, even when it does not fit', () => {
    expect(fitLessons(lessons, 5).map((lesson) => lesson.id)).toEqual(['l-a0-01-1']);
    expect(fitLessons(lessons, 0)).toHaveLength(1);
    expect(fitLessons([], 60)).toEqual([]);
  });

  it('plans several lessons on a normal day when the unit has them', () => {
    const mission = buildMission({
      date: '2026-12-10',
      goalMinutes: 60,
      level: 'A0',
      dayType: 'normal',
      strandHistory7d: { input: 0, output: 0, language: 0, fluency: 0 },
      dueCards: [],
      reviewBatch: 100,
      newCardBudget: 25,
      unit: { unitId: 'u-a0-01', levelCheckpointDue: false, nextLessons: lessons },
      errorStats7d: {},
      inputQueue: [],
      outputQueue: [],
    });
    const lesson = mission.blocks.find((block) => block.payload.kind === 'lesson');
    expect(lesson?.payload.kind === 'lesson' && lesson.payload.lessonIds.length).toBeGreaterThan(1);
  });
});

describe('rest weekday, game and first day', () => {
  it('never turns a day into the light day when the learner has not chosen one', () => {
    const normal = { hour: 10, eveningHour: 23, weekday: 0, restWeekday: null, missedDays: 0 };
    expect(inferDayType(normal)).toBe('normal');
    expect(inferDayType({ ...normal, restWeekday: 0 })).toBe('weekly');
    expect(inferDayType({ ...normal, restWeekday: 0, missedDays: 2 })).toBe('catch-up');
  });

  it('plays the game that was chosen, and the speed round when none was', () => {
    const chosen = buildMission(base({ gameId: 'hunt' }));
    expect(chosen.blocks.find((block) => block.kind === 'game')?.payload).toEqual({
      kind: 'game',
      gameId: 'hunt',
    });
    const fallback = buildMission(base());
    expect(fallback.blocks.find((block) => block.kind === 'game')?.payload).toEqual({
      kind: 'game',
      gameId: 'speed',
    });
  });

  it('knows the first day: nothing done in the last week and nothing due', () => {
    const none = { input: 0, output: 0, language: 0, fluency: 0 };
    expect(isFirstDay(none, 0)).toBe(true);
    expect(isFirstDay(none, 3)).toBe(false);
    expect(isFirstDay({ ...none, language: 5 }, 0)).toBe(false);
  });
});
