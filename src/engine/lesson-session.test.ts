import { describe, expect, it } from 'vitest';
import type { Exercise, Lesson } from '@/data/schemas';
import {
  applyEvent,
  currentItem,
  isFinished,
  MAX_RETRIES,
  peakEndOrder,
  replay,
  RETRY_GAP_MAX,
  RETRY_GAP_MIN,
  segments,
  startSession,
  summarise,
  unitIdOfLesson,
  type Outcome,
  type SessionDeps,
  type SessionEvent,
  type SessionState,
} from './lesson-session';
import type { RetryPool } from './retry-format';

type Difficulty = 1 | 2 | 3 | 4 | 5;

const common = { cefr: 'A1', skill: 'vocabulary', strand: 'language', explainAz: 'İzah.' } as const;

function mcq(n: number, difficulty: Difficulty = 1, target = `w-w${n}#1`): Exercise {
  return {
    ...common,
    id: `ex-a1-01-${String(n).padStart(3, '0')}`,
    type: 'mcq-meaning',
    targets: [target],
    difficulty,
    stem: { en: `word${n}` },
    options: ['bir', 'iki', 'üç'],
    answer: 0,
  };
}

function typed(n: number, target: string): Exercise {
  return {
    ...common,
    id: `ex-a1-01-${String(n).padStart(3, '0')}`,
    type: 'listen-type',
    targets: [target],
    difficulty: 2,
    audioText: `word${n}`,
    accepted: [`word${n}`],
  };
}

function speak(n: number): Exercise {
  return {
    ...common,
    id: `ex-a1-01-${String(n).padStart(3, '0')}`,
    type: 'speak-aloud',
    targets: ['ch-hi-im'],
    difficulty: 2,
    en: 'Hi.',
    az: 'Salam.',
  };
}

function lesson(steps: Lesson['steps']): Lesson {
  return { id: 'l-a1-01-2', kind: 'words', titleAz: 'Dərs', estimatedMinutes: 10, steps };
}

function exerciseStep(exercise: Exercise): Lesson['steps'][number] {
  return { type: 'exercise', exerciseId: exercise.id };
}

function setup(exercises: Exercise[], steps?: Lesson['steps']): SessionDeps {
  const bank = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const pool: RetryPool = {
    exercises,
    sense: () => undefined,
    neighbours: () => [],
  };
  return { lesson: lesson(steps ?? exercises.map(exerciseStep)), bank, pool };
}

function outcome(correct: boolean, patch: Partial<Outcome> = {}): Outcome {
  return {
    exerciseId: 'ex-a1-01-001',
    type: 'mcq-meaning',
    correct,
    almost: false,
    skipped: false,
    score: correct ? 1 : 0,
    selfRated: false,
    hints: 0,
    peeks: 0,
    ms: 1000,
    tags: [],
    given: 'x',
    ...patch,
  };
}

function answerCurrent(state: SessionState, deps: SessionDeps, correct: boolean): SessionState {
  const item = currentItem(state);
  if (!item) throw new Error('nothing to answer');
  const event: SessionEvent = {
    kind: 'answer',
    key: item.key,
    outcome: outcome(correct, { exerciseId: item.exercise?.id ?? 'none' }),
  };
  return applyEvent(state, event, deps);
}

describe('starting', () => {
  it('turns the lesson steps into items and skips broken references', () => {
    const exercises = [mcq(1), mcq(2)];
    const deps = setup(exercises, [
      { type: 'intro-word', itemId: 'w-w1#1' },
      exerciseStep(exercises[0] as Exercise),
      { type: 'exercise', exerciseId: 'ex-a1-01-999' },
      exerciseStep(exercises[1] as Exercise),
    ]);
    const state = startSession(deps);
    expect(state.items.map((item) => item.key)).toEqual(['s0', 's1', 's3']);
    expect(currentItem(state)?.step.type).toBe('intro-word');
    expect(isFinished(state)).toBe(false);
  });

  it('moves the easiest closing exercise to the end of the trailing run', () => {
    const hard = mcq(1, 4);
    const easy = typed(2, 'w-w2#1');
    const medium = mcq(3, 3);
    const easiest: Exercise = {
      ...common,
      id: 'ex-a1-01-004',
      type: 'true-false',
      targets: ['w-w4#1'],
      difficulty: 1,
      statement: 'x',
      answer: true,
      refId: 'dl-a1-01-1',
    };
    const deps = setup([hard, easy, medium, easiest]);
    const order = peakEndOrder(
      startSession({ ...deps, lesson: lesson([hard, medium, easy, easiest].map(exerciseStep)) })
        .items,
    );
    expect(order.at(-1)?.exercise?.difficulty).toBe(1);
    const unchanged = peakEndOrder(startSession(setup([hard, easy])).items);
    expect(unchanged.map((item) => item.key)).toEqual(['s0', 's1']);
  });

  it('keeps the order when moving would create four of one type in a row', () => {
    const items = [mcq(1, 1), mcq(2, 2), mcq(3, 2), typed(4, 'w-w4#1'), mcq(5, 3)];
    const deps = setup(items);
    const original = startSession(deps).items;
    const ordered = peakEndOrder(original);
    expect(ordered.length).toBe(original.length);
  });

  it('ignores a trailing teaching step when ordering', () => {
    const exercises = [mcq(1, 3), mcq(2, 1)];
    const deps = setup(exercises, [
      ...exercises.map(exerciseStep),
      { type: 'note', noteId: 'n-a1-01-1' },
    ]);
    expect(startSession(deps).items.at(-1)?.step.type).toBe('note');
  });
});

describe('answering', () => {
  it('advances on a teaching step and on a correct answer without retries', () => {
    const exercises = [mcq(1), mcq(2)];
    const deps = setup(exercises, [
      { type: 'intro-word', itemId: 'w-w1#1' },
      ...exercises.map(exerciseStep),
    ]);
    let state = startSession(deps);
    state = applyEvent(state, { kind: 'teach', key: 's0' }, deps);
    state = answerCurrent(state, deps, true);
    state = answerCurrent(state, deps, true);
    expect(isFinished(state)).toBe(true);
    expect(state.items).toHaveLength(3);
    expect(state.history).toHaveLength(2);
  });

  it('inserts a retry three to five items later in a different format', () => {
    const exercises = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
      mcq(n, 1, n === 1 ? 'w-a#1' : `w-w${n}#1`),
    );
    const alternative = typed(20, 'w-a#1');
    const deps = setup([...exercises, alternative], exercises.map(exerciseStep));
    let state = startSession(deps);
    state = answerCurrent(state, deps, false);
    const retryAt = state.items.findIndex((item) => item.retryOf === 's0');
    expect(retryAt).toBeGreaterThanOrEqual(1 + RETRY_GAP_MIN);
    expect(retryAt).toBeLessThanOrEqual(1 + RETRY_GAP_MAX);
    const retry = state.items[retryAt];
    expect(retry?.attempt).toBe(1);
    expect(retry?.exercise?.type).toBe('listen-type');
    expect(state.retries['s0']).toBe(1);
  });

  it('appends the retry when the lesson is about to end', () => {
    const deps = setup([mcq(1), mcq(2)]);
    let state = startSession(deps);
    state = answerCurrent(state, deps, true);
    state = answerCurrent(state, deps, false);
    expect(state.items.at(-1)?.retryOf).toBe('s1');
    expect(isFinished(state)).toBe(false);
  });

  it('stops retrying after the maximum and adds a closing win', () => {
    const deps = setup([mcq(1), mcq(2)]);
    let state = startSession(deps);
    state = answerCurrent(state, deps, true);
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
      state = answerCurrent(state, deps, false);
    }
    expect(state.retries['s1']).toBe(MAX_RETRIES);
    const last = state.items.at(-1);
    expect(last?.closer).toBe(true);
    expect(last?.exercise?.id).toBe('ex-a1-01-001');
    state = answerCurrent(state, deps, true);
    expect(isFinished(state)).toBe(true);
  });

  it('in exam mode never retries a wrong answer and never adds a closing win', () => {
    const deps = { ...setup([mcq(1), mcq(2)]), exam: true };
    let state = startSession(deps);
    state = answerCurrent(state, deps, false);
    state = answerCurrent(state, deps, false);
    expect(isFinished(state)).toBe(true);
    expect(state.items).toHaveLength(2);
    expect(state.retries).toEqual({});
    expect(state.items.some((item) => item.closer)).toBe(false);
  });

  it('does not add a closer when the last answer is right', () => {
    const deps = setup([mcq(1), mcq(2)]);
    let state = startSession(deps);
    state = answerCurrent(state, deps, false);
    state = answerCurrent(state, deps, true);
    state = answerCurrent(state, deps, true);
    expect(isFinished(state)).toBe(true);
    expect(state.items.some((item) => item.closer)).toBe(false);
  });

  it('never retries a self rated exercise', () => {
    const deps = setup([speak(1), mcq(2)]);
    let state = startSession(deps);
    const item = currentItem(state);
    state = applyEvent(
      state,
      {
        kind: 'answer',
        key: item?.key ?? '',
        outcome: outcome(false, {
          selfRated: true,
          type: 'speak-aloud',
          exerciseId: 'ex-a1-01-001',
        }),
      },
      deps,
    );
    expect(state.items).toHaveLength(2);
  });

  it('treats a skipped exercise like a miss that comes back later', () => {
    const deps = setup([mcq(1), mcq(2), mcq(3)]);
    let state = startSession(deps);
    state = applyEvent(
      state,
      { kind: 'skip', key: 's0', outcome: outcome(false, { skipped: true }) },
      deps,
    );
    expect(state.items.some((item) => item.retryOf === 's0')).toBe(true);
  });

  it('ignores an event for an item that is not current', () => {
    const deps = setup([mcq(1), mcq(2)]);
    const state = startSession(deps);
    expect(applyEvent(state, { kind: 'teach', key: 's1' }, deps)).toBe(state);
  });
});

describe('replay and progress', () => {
  it('rebuilds the same state from the stored events', () => {
    const exercises = [mcq(1), mcq(2), mcq(3), mcq(4)];
    const deps = setup([...exercises, typed(9, 'w-w2#1')]);
    let state = startSession(deps);
    const events: SessionEvent[] = [];
    for (const correct of [true, false, true]) {
      const item = currentItem(state);
      const event: SessionEvent = {
        kind: 'answer',
        key: item?.key ?? '',
        outcome: outcome(correct, { exerciseId: item?.exercise?.id ?? '' }),
      };
      events.push(event);
      state = applyEvent(state, event, deps);
    }
    const rebuilt = replay(deps, events);
    expect(rebuilt).toEqual(state);
  });

  it('returns null when stored events no longer fit the lesson', () => {
    const deps = setup([mcq(1)]);
    expect(replay(deps, [{ kind: 'teach', key: 'gone' }])).toBeNull();
  });

  it('describes progress per item', () => {
    const deps = setup([mcq(1), mcq(2), mcq(3)]);
    let state = startSession(deps);
    state = answerCurrent(state, deps, true);
    state = answerCurrent(state, deps, false);
    expect(segments(state).slice(0, 3)).toEqual(['done', 'wrong', 'current']);
    expect(segments(state).at(-1)).toBe('todo');
  });

  it('summarises first tries and counts retries, hints and peeks', () => {
    const deps = setup([mcq(1), mcq(2), mcq(3)]);
    let state = startSession(deps);
    state = applyEvent(
      state,
      {
        kind: 'answer',
        key: 's0',
        outcome: outcome(true, { hints: 1, peeks: 2, exerciseId: 'ex-a1-01-001' }),
      },
      deps,
    );
    state = applyEvent(
      state,
      { kind: 'answer', key: 's1', outcome: outcome(false, { exerciseId: 'ex-a1-01-002' }) },
      deps,
    );
    state = answerCurrent(state, deps, true);
    const summary = summarise(state);
    expect(summary.exercises).toBe(3);
    expect(summary.firstTryCorrect).toBe(2);
    expect(summary.accuracy).toBeCloseTo(2 / 3);
    expect(summary.retried).toBe(1);
    expect(summary.hintsUsed).toBe(1);
    expect(summary.peeks).toBe(2);
    expect(summary.weak).toEqual(['ex-a1-01-002']);
  });

  it('counts teaching steps as introduced items', () => {
    const deps = setup(
      [mcq(1)],
      [
        { type: 'intro-word', itemId: 'w-a#1' },
        { type: 'intro-word', itemId: 'w-b#1' },
        { type: 'intro-chunk', itemId: 'ch-x' },
        { type: 'exercise', exerciseId: 'ex-a1-01-001' },
      ],
    );
    const summary = summarise(startSession(deps));
    expect(summary.wordsIntroduced).toBe(2);
    expect(summary.chunksIntroduced).toBe(1);
    expect(summary.accuracy).toBe(1);
  });

  it('finds the unit of a lesson id', () => {
    expect(unitIdOfLesson('l-a0-03-7')).toBe('u-a0-03');
    expect(unitIdOfLesson('nonsense')).toBeNull();
  });
});
