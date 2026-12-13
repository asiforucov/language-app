import { describe, expect, it } from 'vitest';
import type { Card, Word } from '@/data/schemas';
import { checkAnswer } from '@/engine/answer-check';
import { createItemCards } from '@/engine/srs';
import { goldenContext } from '@/test/golden';
import { right } from '../../test/solve';
import { buildReviewData } from '../review/review-data';
import {
  accuracyOf,
  applyAnswer,
  BASE_POINTS,
  EMPTY_TALLY,
  GAMES,
  gameInfo,
  isRecord,
  multiplier,
} from './game-core';
import {
  buildChoiceItems,
  buildFallingItems,
  COMPOUNDS,
  knownLemmas,
  type KnownInput,
} from './game-items';

const ctx = goldenContext();
const now = new Date('2026-12-10T10:00:00Z');
const words = [...ctx.words.values()];
const chunks = [...ctx.chunks.values()];

function input(extraWords: Word[] = [], extraCards: Card[] = []): KnownInput {
  const all = [...words, ...extraWords];
  const data = buildReviewData(all, chunks, []);
  return {
    cards: [
      ...all.flatMap((word) => createItemCards(`${word.id}#1`, 'word', word.cefr, now)),
      ...chunks.flatMap((chunk) => createItemCards(chunk.id, 'chunk', chunk.cefr, now)),
      ...extraCards,
    ],
    sources: data.sources,
    words: new Map(all.map((word) => [word.id, word])),
    chunks: new Map(chunks.map((chunk) => [chunk.id, chunk])),
  };
}

describe('the game scoring', () => {
  it('raises the multiplier every three right answers up to three times', () => {
    expect([0, 2, 3, 6, 9, 12, 30].map(multiplier)).toEqual([1, 1, 1.5, 2, 2.5, 3, 3]);
  });

  it('scores with the multiplier of the streak so far, resets it on a miss and remembers misses', () => {
    let tally = EMPTY_TALLY;
    for (let step = 0; step < 4; step += 1) tally = applyAnswer(tally, true);
    expect(tally.score).toBe(BASE_POINTS * 3 + BASE_POINTS * 1.5);
    expect(tally.streak).toBe(4);
    tally = applyAnswer(tally, false, { id: 'x', itemId: undefined, prompt: 'p', answer: 'a' });
    expect(tally).toMatchObject({ streak: 0, bestStreak: 4, right: 4, wrong: 1 });
    expect(tally.missed).toEqual([{ id: 'x', itemId: undefined, prompt: 'p', answer: 'a' }]);
    expect(accuracyOf(tally)).toBeCloseTo(0.8);
    expect(accuracyOf(EMPTY_TALLY)).toBe(0);
  });

  it('counts a record only for a positive score above the previous best', () => {
    const scored = applyAnswer(EMPTY_TALLY, true);
    expect(isRecord(scored, undefined)).toBe(true);
    expect(isRecord(scored, 10)).toBe(false);
    expect(isRecord(EMPTY_TALLY, undefined)).toBe(false);
  });

  it('lists every game once with a mode and a positive length', () => {
    expect(new Set(GAMES.map((game) => game.id)).size).toBe(GAMES.length);
    expect(gameInfo('speed')?.mode).toBe('choice');
    expect(gameInfo('nothing')).toBeUndefined();
  });
});

describe('game items from the words and phrases the learner already has', () => {
  it('speed: solvable choice questions, repeatable per seed', () => {
    const items = buildChoiceItems('speed', input(), 6, 'a');
    expect(items.length).toBeGreaterThan(2);
    for (const exercise of items) {
      expect(['mcq-meaning', 'mcq-reverse', 'image-pick']).toContain(exercise.type);
      expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    }
    expect(buildChoiceItems('speed', input(), 6, 'a')).toEqual(items);
  });

  it('hunt: only listening choices', () => {
    const items = buildChoiceItems('hunt', input(), 6, 'h');
    expect(items.length).toBeGreaterThan(2);
    expect(items.every((exercise) => exercise.type === 'listen-pick')).toBe(true);
  });

  it('train: sentences to build from known phrases', () => {
    const items = buildChoiceItems('train', input(), 3, 't');
    expect(items.length).toBeGreaterThan(0);
    for (const exercise of items) {
      expect(exercise.type).toBe('build-sentence');
      expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    }
  });

  it('article: blanks an article of a known example and offers a, an and the', () => {
    const items = buildChoiceItems('article', input(), 5, 'r');
    expect(items.length).toBeGreaterThan(0);
    for (const exercise of items) {
      if (exercise.type !== 'cloze-choice') throw new Error('expected cloze-choice');
      expect(exercise.options).toEqual(['a', 'an', 'the']);
      expect(
        `${exercise.before}${exercise.options[exercise.answer] ?? ''}${exercise.after}`,
      ).toMatch(/\b(a|an|the)\b/i);
      expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    }
  });

  it('trap: asks for the right meaning of a false friend and explains the trap on a wrong pick', () => {
    const base = words[0];
    if (!base) throw new Error('no words');
    const friend: Word = {
      ...base,
      id: 'w-magazine',
      lemma: 'magazine',
      falseFriend: { trapAz: 'mağaza', noteAz: '«magazine» jurnaldır, mağaza yox.' },
      senses: [
        {
          ...base.senses[0],
          n: 1,
          meaningAz: ['jurnal'],
          examples: base.senses[0]?.examples ?? [],
        },
      ] as Word['senses'],
    };
    const items = buildChoiceItems('trap', input([friend]), 3, 'f');
    const item = items.find((exercise) => exercise.targets[0] === 'w-magazine#1');
    if (item?.type !== 'mcq-meaning') throw new Error('expected the false friend question');
    expect(item.options).toContain('mağaza');
    expect(item.options[item.answer]).toBe('jurnal');
    const wrong = checkAnswer(item, { kind: 'choice', index: item.options.indexOf('mağaza') });
    expect(wrong.wrongExplain).toContain('jurnaldır');
    expect(buildChoiceItems('trap', input(), 3, 'f')).toEqual([]);
  });

  it('lego: only compounds whose parts, or the whole word, the learner knows', () => {
    const base = words[0];
    if (!base) throw new Error('no words');
    const known = (lemma: string): Card[] => createItemCards(`w-${lemma}#1`, 'word', 'A0', now);
    const none = buildChoiceItems('lego', input(), 4, 'l');
    expect(none).toEqual([]);
    const cards = [...known('foot'), ...known('ball'), ...known('keyboard')];
    const items = buildChoiceItems('lego', input([], cards), 4, 'l');
    const ids = items.map((exercise) => exercise.id).sort();
    expect(ids).toEqual(['game-lego-foot-ball', 'game-lego-key-board']);
    for (const exercise of items) expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    expect(knownLemmas(cards).has('keyboard')).toBe(true);
    expect(COMPOUNDS.length).toBeGreaterThan(10);
  });

  it('duel: only pairs whose two words the learner already has', () => {
    expect(buildChoiceItems('duel', input(), 6, 'd')).toEqual([]);
    const base = words[0];
    if (!base) throw new Error('no words');
    const named = (id: string, lemma: string): Word => ({ ...base, id, lemma });
    const pairs = ['think', 'sink', 'three', 'tree', 'thank', 'tank', 'path', 'pass'];
    const extra = pairs.map((lemma) => named(`w-${lemma}`, lemma));
    const items = buildChoiceItems('duel', input(extra), 8, 'd');
    expect(items.length).toBeGreaterThanOrEqual(4);
    const known = new Set(pairs);
    for (const exercise of items) {
      if (exercise.type !== 'minimal-pair') throw new Error('expected minimal-pair');
      expect(known.has(exercise.pair[0])).toBe(true);
      expect(known.has(exercise.pair[1])).toBe(true);
      expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    }
  });

  it('falling: single words with their Azerbaijani cue', () => {
    const items = buildFallingItems(input(), 5, 'g');
    expect(items.length).toBeGreaterThan(2);
    for (const item of items) {
      expect(item.answer).toMatch(/^[A-Za-z]{3,10}$/);
      expect(item.cue).not.toBe('');
    }
  });
});
