import { describe, expect, it } from 'vitest';
import type { PlacementItem } from '@/data/schemas';
import {
  answerPlacement,
  nextPlacementItem,
  PLACEMENT_MAX_ITEMS,
  PLACEMENT_MIN_ITEMS,
  placementResult,
  placementTop,
  PLACEMENT_MIN_LEVEL_ITEMS,
  startPlacement,
  startUnitFor,
  type PlacementSection,
  type PlacementState,
} from './placement';
import { createRng } from './rng';
import type { CefrLevel } from './taxonomy';

function item(id: string, level: CefrLevel, section: PlacementSection): PlacementItem {
  return {
    id,
    level,
    section,
    exercise: {
      id: `pl-${level.toLowerCase()}-${id.slice(-3)}`,
      type: 'true-false',
      cefr: level,
      skill: 'vocabulary',
      strand: 'language',
      targets: ['w-x#1'],
      difficulty: 1,
      explainAz: 'İzah.',
      statement: 'x',
      answer: true,
      refId: 'r',
    },
  };
}

function bank(levels: readonly CefrLevel[] = ['A0', 'A1', 'A2']): PlacementItem[] {
  const sections: PlacementSection[] = ['vocab', 'pseudo', 'grammar', 'reading', 'listening'];
  return levels.flatMap((level) =>
    sections.flatMap((section) =>
      Array.from({ length: 6 }, (_, index) =>
        item(`${level}-${section}-${String(index).padStart(3, '0')}`, level, section),
      ),
    ),
  );
}

function run(
  decide: (
    candidate: PlacementItem,
    state: PlacementState,
  ) => { correct: boolean; claimed?: boolean },
  seed = 'x',
  items: readonly PlacementItem[] = bank(),
): { state: PlacementState; asked: PlacementItem[] } {
  const rng = createRng(seed);
  let state = startPlacement(items);
  const asked: PlacementItem[] = [];
  for (let guard = 0; guard < 40; guard += 1) {
    const candidate = nextPlacementItem(state, items, rng);
    if (!candidate) break;
    asked.push(candidate);
    const choice = decide(candidate, state);
    state = answerPlacement(state, candidate, choice.correct, choice.claimed ?? null);
    if (state.done) break;
  }
  return { state, asked };
}

describe('placement test', () => {
  it('starts at A1, rotates sections and never repeats an item', () => {
    const { asked } = run(() => ({ correct: true }));
    expect(asked[0]?.section).toBe('vocab');
    expect(asked[1]?.section).toBe('grammar');
    expect(new Set(asked.map((entry) => entry.id)).size).toBe(asked.length);
  });

  it('goes up to A2 when everything is right and stops at the limit', () => {
    const { state, asked } = run(() => ({ correct: true }));
    const result = placementResult(state);
    expect(result.level).toBe('A2');
    expect(asked.length).toBeLessThanOrEqual(PLACEMENT_MAX_ITEMS);
    expect(state.done).toBe(true);
  });

  it('puts a learner who misses the first four real items at A0 straight away', () => {
    const { state, asked } = run(() => ({ correct: false }));
    expect(asked.length).toBe(5);
    expect(asked.filter((entry) => entry.section !== 'pseudo')).toHaveLength(4);
    expect(placementResult(state).level).toBe('A0');
  });

  it('settles near the real level when the learner is right below it and wrong above it', () => {
    const { state } = run((candidate) => ({ correct: candidate.level !== 'A2' }), 'mixed');
    const result = placementResult(state);
    expect(['A1', 'A2']).toContain(result.level);
    expect(result.answered).toBeGreaterThanOrEqual(PLACEMENT_MIN_ITEMS);
    expect(state.done).toBe(true);
  });

  it('keeps asking until at least eight items when the answers are mixed', () => {
    const { asked } = run(
      (candidate, state) => ({
        correct: state.answers.length % 2 === 0 || candidate.level === 'A0',
      }),
      'zigzag',
    );
    expect(asked.length).toBeGreaterThanOrEqual(PLACEMENT_MIN_ITEMS);
  });

  it('claiming to know pseudo-words lowers the vocabulary estimate and the level', () => {
    const honest = run(
      (candidate) => ({ correct: true, claimed: candidate.section === 'pseudo' ? false : true }),
      'same',
    );
    const boaster = run(() => ({ correct: true, claimed: true }), 'same');
    const honestResult = placementResult(honest.state);
    const boasterResult = placementResult(boaster.state);
    expect(boasterResult.pseudoClaimed).toBeGreaterThan(0);
    expect(boasterResult.guessingPenalty).toBe(true);
    expect(honestResult.guessingPenalty).toBe(false);
    expect(boasterResult.estimate).toBeLessThan(honestResult.estimate);
    expect(boasterResult.level <= honestResult.level).toBe(true);
  });

  it('does not change anything after it is done', () => {
    const { state } = run(() => ({ correct: false }));
    const again = answerPlacement(state, item('A0-vocab-999', 'A0', 'vocab'), true);
    expect(again).toBe(state);
    expect(nextPlacementItem(state, bank(), createRng('x'))).toBeNull();
  });

  it('returns null when the bank is exhausted', () => {
    expect(nextPlacementItem(startPlacement([]), [], createRng('x'))).toBeNull();
  });

  it('reports low confidence for a very short test and counts vocabulary hits', () => {
    const { state } = run(() => ({ correct: false }));
    const result = placementResult(state);
    expect(result.confidence).toBe('low');
    expect(result.vocabShown).toBeGreaterThan(0);
    expect(result.vocabKnown).toBe(0);
  });
});

describe('the top level of the bank', () => {
  const thin = (level: CefrLevel, count: number) => bank([level]).slice(0, count);

  it('is the highest level that has enough items, so a longer bank raises it without code changes', () => {
    expect(placementTop([])).toBe(0);
    expect(placementTop(bank())).toBe(2);
    expect(placementTop(bank(['A0', 'A1', 'A2', 'B1', 'B2']))).toBe(4);
    expect(placementTop(bank(['A0', 'A1', 'A2', 'B1', 'B2', 'C1']))).toBe(5);
  });

  it('skips a level that has too few items and falls back to the level below', () => {
    const items = [...bank(), ...thin('B1', PLACEMENT_MIN_LEVEL_ITEMS - 1)];
    expect(placementTop(items)).toBe(2);
    expect(placementTop([...bank(), ...thin('B1', PLACEMENT_MIN_LEVEL_ITEMS)])).toBe(3);
  });

  it('allows a gap and still uses the highest level that has enough items', () => {
    expect(placementTop([...bank(['A0', 'A1']), ...bank(['B1'])])).toBe(3);
  });

  it('uses the highest level with any item when no level has enough', () => {
    expect(placementTop(thin('A1', 2))).toBe(1);
    expect(placementTop([...thin('A0', 2), ...thin('A2', 1)])).toBe(2);
  });

  it('never asks an item above the top and never places the learner above it', () => {
    const items = [...bank(), ...thin('B1', PLACEMENT_MIN_LEVEL_ITEMS - 1)];
    const { state, asked } = run(() => ({ correct: true }), 'thin', items);
    expect(asked.every((entry) => entry.level !== 'B1')).toBe(true);
    expect(state.top).toBe(2);
    const result = placementResult(state);
    expect(result.level).toBe('A2');
    expect(result.capped).toBe(true);
  });

  it('carries a learner who keeps answering right up to the new top of a longer bank', () => {
    const items = bank(['A0', 'A1', 'A2', 'B1', 'B2']);
    const { state, asked } = run(() => ({ correct: true }), 'long', items);
    const result = placementResult(state);
    expect(result.level).toBe('B2');
    expect(result.capped).toBe(true);
    expect(asked.some((entry) => entry.level === 'B2')).toBe(true);
    expect(asked.length).toBeLessThanOrEqual(PLACEMENT_MAX_ITEMS);
  });

  it('does not call a result capped when it is below the top or the bank already reaches C1', () => {
    expect(placementResult(run(() => ({ correct: false })).state).capped).toBe(false);
    const full = bank(['A0', 'A1', 'A2', 'B1', 'B2', 'C1']);
    expect(placementResult(run(() => ({ correct: true }), 'full', full).state).capped).toBe(false);
  });

  it('starts at A1 or, when the bank stops at A0, at A0', () => {
    expect(startPlacement(bank()).estimate).toBe(1);
    const state = startPlacement(bank(['A0']));
    expect(state.estimate).toBe(0);
    expect(state.top).toBe(0);
  });

  it('asks nothing when every item left is above the top, so the check ends with a result', () => {
    const only = thin('B2', PLACEMENT_MIN_LEVEL_ITEMS - 1);
    expect(nextPlacementItem(startPlacement(only), only, createRng('x'))).not.toBeNull();
    const withTop = [...bank(['A0']), ...only];
    const state = startPlacement(withTop);
    expect(nextPlacementItem(state, only, createRng('x'))).toBeNull();
  });
});

describe('start unit', () => {
  const authored = ['u-a0-01', 'u-a0-02', 'u-a0-08', 'u-a1-01', 'u-a1-02'];
  it('maps a level to its first authored unit and falls back to the last earlier unit', () => {
    expect(startUnitFor('A0', authored)).toBe('u-a0-01');
    expect(startUnitFor('A1', authored)).toBe('u-a1-01');
    expect(startUnitFor('A2', authored)).toBe('u-a1-02');
    expect(startUnitFor('A1', ['u-a0-01', 'u-a0-08'])).toBe('u-a0-08');
    expect(startUnitFor('A0', [])).toBeNull();
  });
});
