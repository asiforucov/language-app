import type { PlacementItem } from '@/data/schemas';
import type { Rng } from './rng';
import { CEFR_LEVELS, cefrIndex, type CefrLevel } from './taxonomy';

export type PlacementSection = PlacementItem['section'];

export const PLACEMENT_MIN_ITEMS = 8;
export const PLACEMENT_MAX_ITEMS = 15;
export const PLACEMENT_START = 1;
export const PLACEMENT_MIN_LEVEL_ITEMS = 6;
export const PLACEMENT_CEILING = 0.49;
export const SETTLED_SPREAD = 0.25;
export const PSEUDO_PENALTY = 0.5;
export const SECTION_ORDER: readonly PlacementSection[] = [
  'vocab',
  'grammar',
  'vocab',
  'pseudo',
  'reading',
  'vocab',
  'listening',
  'grammar',
  'pseudo',
  'vocab',
  'reading',
  'listening',
];

export interface PlacementAnswer {
  itemId: string;
  level: CefrLevel;
  section: PlacementSection;
  correct: boolean;
  claimedKnown: boolean | null;
}

export interface PlacementState {
  answers: PlacementAnswer[];
  estimate: number;
  trail: number[];
  top: number;
  done: boolean;
}

export interface PlacementResult {
  level: CefrLevel;
  estimate: number;
  answered: number;
  confidence: 'low' | 'medium' | 'high';
  pseudoShown: number;
  pseudoClaimed: number;
  guessingPenalty: boolean;
  vocabKnown: number;
  vocabShown: number;
  capped: boolean;
}

export function placementTop(bank: readonly PlacementItem[]): number {
  const counts = new Map<number, number>();
  for (const item of bank) {
    const index = cefrIndex(item.level);
    counts.set(index, (counts.get(index) ?? 0) + 1);
  }
  const levels = [...counts.keys()].sort((a, b) => b - a);
  return (
    levels.find((index) => (counts.get(index) ?? 0) >= PLACEMENT_MIN_LEVEL_ITEMS) ?? levels[0] ?? 0
  );
}

export function startPlacement(bank: readonly PlacementItem[]): PlacementState {
  const top = placementTop(bank);
  const start = Math.min(PLACEMENT_START, top);
  return { answers: [], estimate: start, trail: [start], top, done: false };
}

function stepSize(answered: number): number {
  return Math.max(0.2, 1 / (1 + 0.45 * answered));
}

function clampEstimate(value: number, top: number): number {
  return Math.min(top + PLACEMENT_CEILING, Math.max(0, value));
}

function stopped(answers: readonly PlacementAnswer[], trail: readonly number[]): boolean {
  if (answers.length >= PLACEMENT_MAX_ITEMS) return true;
  const real = answers.filter((answer) => answer.section !== 'pseudo').slice(0, 4);
  if (real.length === 4 && real.every((answer) => !answer.correct)) return true;
  if (answers.length < PLACEMENT_MIN_ITEMS) return false;
  const recent = trail.slice(-5);
  return Math.max(...recent) - Math.min(...recent) <= SETTLED_SPREAD;
}

export function answerPlacement(
  state: PlacementState,
  item: PlacementItem,
  correct: boolean,
  claimedKnown: boolean | null = null,
): PlacementState {
  if (state.done) return state;
  const step = stepSize(state.answers.length);
  const falseAlarm = item.section === 'pseudo' && claimedKnown === true;
  let estimate = state.estimate;
  if (item.section === 'pseudo') {
    estimate += falseAlarm ? -step * 1.5 : 0.05;
  } else {
    estimate += correct ? step : -step;
  }
  estimate = clampEstimate(estimate, state.top);
  const answers = [
    ...state.answers,
    { itemId: item.id, level: item.level, section: item.section, correct, claimedKnown },
  ];
  const trail = [...state.trail, estimate];
  return { answers, estimate, trail, top: state.top, done: stopped(answers, trail) };
}

export function nextPlacementItem(
  state: PlacementState,
  bank: readonly PlacementItem[],
  rng: Rng,
): PlacementItem | null {
  if (state.done) return null;
  const used = new Set(state.answers.map((answer) => answer.itemId));
  const open = bank.filter((item) => !used.has(item.id) && cefrIndex(item.level) <= state.top);
  if (open.length === 0) return null;
  const wanted = SECTION_ORDER[state.answers.length % SECTION_ORDER.length] ?? 'vocab';
  const target = Math.round(state.estimate);
  const inSection = open.filter((item) => item.section === wanted);
  const pool = inSection.length > 0 ? inSection : open;
  const distance = (item: PlacementItem) => Math.abs(cefrIndex(item.level) - target);
  const closest = Math.min(...pool.map(distance));
  return rng.pick(pool.filter((item) => distance(item) === closest));
}

export function placementResult(state: PlacementState): PlacementResult {
  const pseudo = state.answers.filter((answer) => answer.section === 'pseudo');
  const claimed = pseudo.filter((answer) => answer.claimedKnown === true).length;
  const vocab = state.answers.filter((answer) => answer.section === 'vocab');
  const guessing = pseudo.length >= 2 && claimed / pseudo.length >= 0.5;
  const adjusted = guessing ? state.estimate - PSEUDO_PENALTY : state.estimate;
  const levelIndex = Math.min(state.top, Math.max(0, Math.round(adjusted - 0.25)));
  const spread = Math.max(...state.trail.slice(-5)) - Math.min(...state.trail.slice(-5));
  const confidence: PlacementResult['confidence'] =
    state.answers.length < PLACEMENT_MIN_ITEMS
      ? 'low'
      : spread <= SETTLED_SPREAD
        ? 'high'
        : 'medium';
  return {
    level: CEFR_LEVELS[levelIndex] ?? 'A0',
    estimate: adjusted,
    answered: state.answers.length,
    confidence,
    pseudoShown: pseudo.length,
    pseudoClaimed: claimed,
    guessingPenalty: guessing,
    vocabKnown: vocab.filter((answer) => answer.correct).length,
    vocabShown: vocab.length,
    capped: state.top < CEFR_LEVELS.length - 1 && adjusted >= state.top + PLACEMENT_CEILING,
  };
}

export function startUnitFor(level: CefrLevel, authored: readonly string[]): string | null {
  const prefix = `u-${level.toLowerCase()}-`;
  const own = authored.filter((id) => id.startsWith(prefix)).sort();
  if (own[0]) return own[0];
  for (let index = cefrIndex(level) - 1; index >= 0; index -= 1) {
    const earlier = CEFR_LEVELS[index];
    if (!earlier) continue;
    const found = authored.filter((id) => id.startsWith(`u-${earlier.toLowerCase()}-`)).sort();
    if (found.length > 0) return found.at(-1) ?? null;
  }
  return null;
}
