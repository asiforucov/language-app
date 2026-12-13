import { describe, expect, it } from 'vitest';
import type { Checkpoint } from '@/data/schemas';
import { checkpointMinutes, scoreCheckpoint } from './checkpoint';
import type { Outcome } from './lesson-session';

const checkpoint: Checkpoint = {
  level: 'A0',
  sections: [
    {
      id: 'listening',
      titleAz: 'Dinləmə',
      exerciseIds: ['ex-a0-01-001', 'ex-a0-01-002'],
      minutes: 10,
    },
    {
      id: 'grammar',
      titleAz: 'Qrammatika',
      exerciseIds: ['ex-a0-01-003', 'ex-a0-01-004'],
      minutes: 10,
    },
  ],
  writingTask: 'ex-a0-01-005',
  speakingTasks: ['ex-a0-01-006', 'ex-a0-01-007'],
  passRule: { overall: 0.7, perSection: 0.6 },
};

function outcome(exerciseId: string, score: number): Outcome {
  return {
    exerciseId,
    type: 'mcq-meaning',
    correct: score >= 1,
    almost: false,
    skipped: false,
    score,
    selfRated: false,
    hints: 0,
    peeks: 0,
    ms: 1000,
    tags: [],
    given: '',
  };
}

function all(scores: Record<string, number>): Map<string, Outcome> {
  return new Map(Object.entries(scores).map(([id, score]) => [id, outcome(id, score)]));
}

const perfect = all({
  'ex-a0-01-001': 1,
  'ex-a0-01-002': 1,
  'ex-a0-01-003': 1,
  'ex-a0-01-004': 1,
  'ex-a0-01-005': 1,
  'ex-a0-01-006': 1,
  'ex-a0-01-007': 1,
});

describe('scoring a checkpoint', () => {
  it('passes with everything right and weighs sections by their minutes', () => {
    const result = scoreCheckpoint(checkpoint, perfect);
    expect(result.passed).toBe(true);
    expect(result.overall).toBe(1);
    expect(result.weak).toEqual([]);
    expect(result.sections.map((section) => [section.id, section.items, section.weight])).toEqual([
      ['listening', 2, 10],
      ['grammar', 2, 10],
      ['writing', 1, 8],
      ['speaking', 2, 6],
    ]);
  });

  it('fails when one auto-scored section is below the section minimum, even if the total is high', () => {
    const outcomes = new Map(perfect);
    outcomes.set('ex-a0-01-003', outcome('ex-a0-01-003', 0));
    outcomes.set('ex-a0-01-004', outcome('ex-a0-01-004', 0.4));
    const result = scoreCheckpoint(checkpoint, outcomes);
    expect(result.sections.find((section) => section.id === 'grammar')?.score).toBeCloseTo(0.2);
    expect(result.overall).toBeGreaterThan(0.7);
    expect(result.passed).toBe(false);
    expect(result.weak).toEqual(['grammar']);
  });

  it('does not hold the self-scored sections to the section minimum', () => {
    const outcomes = new Map(perfect);
    outcomes.set('ex-a0-01-005', outcome('ex-a0-01-005', 0.33));
    const result = scoreCheckpoint(checkpoint, outcomes);
    expect(result.overall).toBeGreaterThan(0.7);
    expect(result.passed).toBe(true);
    expect(result.weak).toEqual(['writing']);
  });

  it('fails below the overall threshold and counts a missing answer as zero', () => {
    const outcomes = all({
      'ex-a0-01-001': 1,
      'ex-a0-01-002': 1,
      'ex-a0-01-003': 1,
      'ex-a0-01-004': 1,
    });
    const result = scoreCheckpoint(checkpoint, outcomes);
    expect(result.overall).toBeCloseTo(20 / 34);
    expect(result.passed).toBe(false);
    expect(result.weak).toEqual(['writing', 'speaking']);
  });

  it('adds the writing and speaking time to the section minutes', () => {
    expect(checkpointMinutes(checkpoint)).toBe(20 + 8 + 6);
  });
});
