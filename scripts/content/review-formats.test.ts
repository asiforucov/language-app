import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Card } from '@/data/schemas';
import { checkAnswer } from '@/engine/answer-check';
import { makeReviewExercise, type ReviewSources } from '@/engine/review-format';
import { createRng } from '@/engine/rng';
import { cardKindsFor, newCard } from '@/engine/srs';
import { right } from '../../src/test/solve';
import { loadContent } from './lib/load';

const loaded = loadContent(join(process.cwd(), 'content'));
const words = loaded.words.map((entry) => entry.item);
const chunks = loaded.chunks.map((entry) => entry.item);

const customs = [
  { id: 'cu-ostrich', front: 'ostrich', back: 'dəvəquşu' },
  { id: 'cu-lighthouse', front: 'lighthouse', back: 'mayak', example: 'The lighthouse is old.' },
];

const sentences = [
  { id: 'se-long', front: 'The lighthouse is very old.', back: 'Mayak çox köhnədir.' },
  { id: 'se-single', front: 'Congratulations!', back: 'Təbriklər!' },
];

const sources: ReviewSources = {
  sense(itemId) {
    const [id, number] = itemId.split('#');
    const word = words.find((candidate) => candidate.id === id);
    const sense = word?.senses.find((candidate) => candidate.n === Number(number));
    return word && sense ? { word, sense } : undefined;
  },
  chunk: (itemId) => chunks.find((candidate) => candidate.id === itemId),
  custom: (itemId) => [...customs, ...sentences].find((candidate) => candidate.id === itemId),
  neighboursOf(itemId) {
    const own = itemId.split('#')[0];
    return words
      .filter((word) => word.id !== own)
      .map((word) => ({
        lemma: word.lemma,
        meaningAz: word.senses[0]?.meaningAz[0] ?? '',
        ...(word.image?.kind === 'emoji' ? { image: word.image.value } : {}),
      }));
  },
};

function withStability(card: Card, stability: number): Card {
  return {
    ...card,
    fsrs: { ...card.fsrs, state: 2, stability, reps: 4 },
  };
}

const now = new Date('2026-12-01T10:00:00Z');
const STABILITIES = [0, 10, 45];

function cardsFor(itemId: string, kind: Card['itemKind'], level: Card['level']): Card[] {
  return cardKindsFor(kind).map((cardKind) => newCard({ itemId, itemKind: kind, cardKind, level }, now));
}

describe('review exercises for every card', () => {
  it('make a solvable exercise for each word card at every stability', () => {
    const failures: string[] = [];
    let made = 0;
    for (const word of words) {
      for (const sense of word.senses) {
        for (const card of cardsFor(`${word.id}#${sense.n}`, 'word', word.cefr)) {
          for (const stability of STABILITIES) {
            const exercise = makeReviewExercise(
              stability === 0 ? card : withStability(card, stability),
              sources,
              createRng(`${card.id}:${stability}`),
            );
            if (!exercise) {
              failures.push(`${card.id} @${stability}: no exercise`);
              continue;
            }
            made += 1;
            if (!checkAnswer(exercise, right(exercise)).correct) failures.push(`${card.id} @${stability}: ${exercise.type}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
    expect(made).toBeGreaterThan(500);
  });

  it('make a solvable exercise for each chunk card at every stability', () => {
    const failures: string[] = [];
    for (const chunk of chunks) {
      for (const card of cardsFor(chunk.id, 'chunk', chunk.cefr)) {
        for (const stability of STABILITIES) {
          const exercise = makeReviewExercise(
            stability === 0 ? card : withStability(card, stability),
            sources,
            createRng(`${card.id}:${stability}`),
          );
          if (!exercise) {
            failures.push(`${card.id} @${stability}: no exercise`);
            continue;
          }
          if (!checkAnswer(exercise, right(exercise)).correct) failures.push(`${card.id} @${stability}: ${exercise.type}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('make a solvable exercise for custom words and mined sentences at every stability', () => {
    const failures: string[] = [];
    const cases = [
      ...customs.map((item) => ({ id: item.id, kind: 'custom' as const })),
      ...sentences.map((item) => ({ id: item.id, kind: 'sentence' as const })),
    ];
    for (const entry of cases) {
      for (const card of cardsFor(entry.id, entry.kind, 'A1')) {
        for (const stability of STABILITIES) {
          const exercise = makeReviewExercise(
            stability === 0 ? card : withStability(card, stability),
            sources,
            createRng(`${card.id}:${stability}`),
          );
          if (!exercise) {
            failures.push(`${card.id} @${stability}: no exercise`);
            continue;
          }
          if (!checkAnswer(exercise, right(exercise)).correct) failures.push(`${card.id} @${stability}: ${exercise.type}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('picks the exercise type that matches the card kind of a custom or mined card', () => {
    const recall = newCard({ itemId: 'cu-ostrich', itemKind: 'custom', cardKind: 'recall', level: 'A1' }, now);
    expect(makeReviewExercise(recall, sources, createRng('a'))?.type).toBe('mcq-reverse');
    expect(makeReviewExercise(withStability(recall, 45), sources, createRng('a'))?.type).toBe('translate-type');
    const seen = newCard({ itemId: 'cu-ostrich', itemKind: 'custom', cardKind: 'recognition', level: 'A1' }, now);
    expect(makeReviewExercise(seen, sources, createRng('a'))?.type).toBe('mcq-meaning');
    const build = newCard({ itemId: 'se-long', itemKind: 'sentence', cardKind: 'build', level: 'A1' }, now);
    expect(makeReviewExercise(build, sources, createRng('a'))?.type).toBe('build-sentence');
    expect(makeReviewExercise(withStability(build, 45), sources, createRng('a'))?.type).toBe('translate-type');
    const cloze = newCard({ itemId: 'se-long', itemKind: 'sentence', cardKind: 'cloze', level: 'A1' }, now);
    expect(makeReviewExercise(cloze, sources, createRng('a'))?.type).toBe('cloze-type');
    const lone = newCard({ itemId: 'se-single', itemKind: 'sentence', cardKind: 'cloze', level: 'A1' }, now);
    expect(makeReviewExercise(lone, sources, createRng('a'))?.type).toBe('translate-type');
  });

  it('use harder formats as stability grows and keep the right answer unique among the options', () => {
    const word = words.find((candidate) => candidate.id === 'w-taxi');
    if (!word) throw new Error('w-taxi is missing');
    const recall = newCard({ itemId: 'w-taxi#1', itemKind: 'word', cardKind: 'recall', level: 'A0' }, now);
    const low = makeReviewExercise(recall, sources, createRng('a'));
    const mid = makeReviewExercise(withStability(recall, 10), sources, createRng('a'));
    const high = makeReviewExercise(withStability(recall, 45), sources, createRng('a'));
    expect(low?.type).toBe('mcq-reverse');
    expect(mid?.type).toBe('mcq-reverse');
    expect(high?.type).toBe('translate-type');
    const seen = newCard({ itemId: 'w-taxi#1', itemKind: 'word', cardKind: 'recognition', level: 'A0' }, now);
    expect(['mcq-meaning', 'image-pick']).toContain(makeReviewExercise(seen, sources, createRng('a'))?.type);
    if (mid?.type === 'mcq-reverse') expect(new Set(mid.options).size).toBe(mid.options.length);
  });

  it('returns nothing for an item that no longer exists', () => {
    const ghost = newCard({ itemId: 'w-ghost#1', itemKind: 'word', cardKind: 'recall', level: 'A0' }, now);
    expect(makeReviewExercise(ghost, sources, createRng('x'))).toBeNull();
    const gone = newCard({ itemId: 'cu-gone', itemKind: 'custom', cardKind: 'recall', level: 'A1' }, now);
    expect(makeReviewExercise(gone, sources, createRng('x'))).toBeNull();
    const grammar = newCard({ itemId: 'g-a1-be-present', itemKind: 'grammar', cardKind: 'transform', level: 'A1' }, now);
    expect(makeReviewExercise(grammar, sources, createRng('x'))).toBeNull();
  });
});
