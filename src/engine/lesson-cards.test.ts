import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/data/schemas';
import { aggregateRating, ratingsByTarget } from './lesson-cards';
import { applyEvent, startSession, type Outcome, type SessionDeps } from './lesson-session';

function outcome(patch: Partial<Outcome>): Outcome {
  return {
    exerciseId: 'ex-a1-01-001',
    type: 'mcq-meaning',
    correct: true,
    almost: false,
    skipped: false,
    score: 1,
    selfRated: false,
    hints: 0,
    peeks: 0,
    ms: 1000,
    tags: [],
    given: '',
    ...patch,
  };
}

describe('aggregateRating', () => {
  it('has nothing to say without attempts', () => {
    expect(aggregateRating([])).toBeNull();
  });

  it('rates a clean run Good, a recovered one Hard and a failed one Again', () => {
    expect(aggregateRating([outcome({})])).toBe(3);
    expect(aggregateRating([outcome({ correct: false }), outcome({})])).toBe(2);
    expect(aggregateRating([outcome({ hints: 1 })])).toBe(2);
    expect(aggregateRating([outcome({ almost: true })])).toBe(2);
    expect(aggregateRating([outcome({ correct: false }), outcome({ correct: false })])).toBe(1);
  });

  it('takes the learner rating for a self rated exercise', () => {
    expect(aggregateRating([outcome({ selfRated: true, score: 1 })])).toBe(4);
    expect(aggregateRating([outcome({ selfRated: true, score: 0 })])).toBe(1);
    expect(aggregateRating([outcome({ selfRated: true, score: 1 / 3 })])).toBe(2);
  });
});

describe('ratingsByTarget', () => {
  it('groups outcomes by the items an exercise targets', () => {
    const exercise = (id: string, targets: string[]): Exercise => ({
      id,
      type: 'mcq-meaning',
      cefr: 'A1',
      skill: 'vocabulary',
      strand: 'language',
      targets,
      difficulty: 1,
      explainAz: 'İzah.',
      stem: { en: 'x' },
      options: ['a', 'b'],
      answer: 0,
    });
    const list = [
      exercise('ex-a1-01-001', ['w-a#1']),
      exercise('ex-a1-01-002', ['w-a#1', 'w-b#1']),
    ];
    const deps: SessionDeps = {
      lesson: {
        id: 'l-a1-01-2',
        kind: 'words',
        titleAz: 'Dərs',
        estimatedMinutes: 10,
        steps: list.map((item) => ({ type: 'exercise', exerciseId: item.id })),
      },
      bank: new Map(list.map((item) => [item.id, item])),
      pool: { exercises: list, sense: () => undefined, neighbours: () => [] },
    };
    let state = startSession(deps);
    state = applyEvent(
      state,
      { kind: 'answer', key: 's0', outcome: outcome({ correct: false }) },
      deps,
    );
    state = applyEvent(state, { kind: 'answer', key: 's1', outcome: outcome({}) }, deps);
    const ratings = ratingsByTarget(state);
    expect(ratings.get('w-a#1')).toBe(2);
    expect(ratings.get('w-b#1')).toBe(3);
  });
});
