import { describe, expect, it } from 'vitest';
import type { Exercise, Lesson } from '@/data/schemas';
import { sessionActivity, strandOfItem, ANSWER_SECONDS_CAP } from './activity';
import {
  applyEvent,
  startSession,
  type Outcome,
  type SessionDeps,
  type SessionItem,
} from './lesson-session';

const base = {
  cefr: 'A1',
  strand: 'language',
  explainAz: 'İzah.',
  difficulty: 1,
  targets: ['w-a#1'],
} as const;

function exercise(id: string, fields: Record<string, unknown>): Exercise {
  return { ...base, skill: 'vocabulary', id, ...fields } as unknown as Exercise;
}

function item(step: SessionItem['step'], ex?: Exercise): SessionItem {
  return { key: 's0', step, attempt: 0, ...(ex ? { exercise: ex } : {}) };
}

function outcome(ms: number): Outcome {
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
    ms,
    tags: [],
    given: '',
  };
}

describe('strand of an item', () => {
  it('maps teaching steps and exercise skills to the four strands', () => {
    expect(strandOfItem(item({ type: 'intro-word', itemId: 'w-a#1' }))).toBe('language');
    expect(strandOfItem(item({ type: 'story-page', storyId: 'st-a1-01', page: 0 }))).toBe('input');
    expect(strandOfItem(item({ type: 'dialogue', dialogueId: 'dl-a1-01-1', mode: 'listen' }))).toBe(
      'input',
    );
    expect(
      strandOfItem(item({ type: 'dialogue', dialogueId: 'dl-a1-01-1', mode: 'roleplay' })),
    ).toBe('output');
    expect(strandOfItem(item({ type: 'dialogue', dialogueId: 'dl-a1-01-1', mode: 'shadow' }))).toBe(
      'fluency',
    );
    const step = { type: 'exercise', exerciseId: 'ex-a1-01-001' } as const;
    expect(
      strandOfItem(
        item(
          step,
          exercise('ex-a1-01-001', {
            type: 'listen-type',
            skill: 'listening',
            audioText: 'a',
            accepted: ['a'],
          }),
        ),
      ),
    ).toBe('input');
    expect(
      strandOfItem(
        item(
          step,
          exercise('ex-a1-01-002', { type: 'speak-aloud', skill: 'speaking', en: 'a', az: 'b' }),
        ),
      ),
    ).toBe('output');
    expect(
      strandOfItem(
        item(
          step,
          exercise('ex-a1-01-003', {
            type: 'timed-talk',
            skill: 'speaking',
            topicAz: 'a',
            topicEn: 'a',
            seconds: [30],
            chunkIds: [],
            checklistAz: ['x'],
            model: 'm',
          }),
        ),
      ),
    ).toBe('fluency');
    expect(
      strandOfItem(
        item(
          step,
          exercise('ex-a1-01-004', {
            type: 'cloze-choice',
            before: 'a ',
            after: '',
            options: ['a', 'b'],
            answer: 0,
          }),
        ),
      ),
    ).toBe('language');
  });
});

describe('session activity', () => {
  it('adds answer times (capped) and default times for teaching steps, split by strand', () => {
    const quick = exercise('ex-a1-01-001', {
      type: 'mcq-meaning',
      stem: { en: 'x' },
      options: ['a', 'b'],
      answer: 0,
    });
    const lesson: Lesson = {
      id: 'l-a1-01-2',
      kind: 'words',
      titleAz: 'Dərs',
      estimatedMinutes: 10,
      steps: [
        { type: 'intro-word', itemId: 'w-a#1' },
        { type: 'story-page', storyId: 'st-a1-01', page: 0 },
        { type: 'exercise', exerciseId: quick.id },
      ],
    };
    const deps: SessionDeps = {
      lesson,
      bank: new Map([[quick.id, quick]]),
      pool: { exercises: [quick], sense: () => undefined, neighbours: () => [] },
    };
    let state = startSession(deps);
    state = applyEvent(state, { kind: 'teach', key: 's0' }, deps);
    state = applyEvent(state, { kind: 'teach', key: 's1' }, deps);
    state = applyEvent(state, { kind: 'answer', key: 's2', outcome: outcome(600_000) }, deps);
    const activity = sessionActivity(state);
    expect(activity.strands.language).toBeCloseTo((20 + ANSWER_SECONDS_CAP) / 60, 1);
    expect(activity.strands.input).toBeCloseTo(1, 1);
    expect(activity.minutes).toBeCloseTo((20 + 60 + ANSWER_SECONDS_CAP) / 60, 1);
  });

  it('counts nothing for an untouched session', () => {
    const lesson: Lesson = {
      id: 'l-a1-01-2',
      kind: 'words',
      titleAz: 'Dərs',
      estimatedMinutes: 10,
      steps: [{ type: 'intro-word', itemId: 'w-a#1' }],
    };
    const deps: SessionDeps = {
      lesson,
      bank: new Map(),
      pool: { exercises: [], sense: () => undefined, neighbours: () => [] },
    };
    expect(sessionActivity(startSession(deps)).minutes).toBe(0);
  });
});
