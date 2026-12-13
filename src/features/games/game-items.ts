import type { Card, Chunk, Exercise, Word } from '@/data/schemas';
import { createRng, type Rng } from '@/engine/rng';
import { makeReviewExercise, type ReviewSources } from '@/engine/review-format';
import { minimalPairSet } from '../labs/generators';
import type { LabTexts } from '../labs/lab-data';
import { soundPairs } from '../labs/builders';
import type { LexSentence } from '../lexicon/lexicon-data';
import { buildSentenceTiles } from '../lexicon/word-practice';
import type { GameId, GameInfo } from './game-core';

export interface KnownInput {
  cards: readonly Card[];
  sources: ReviewSources;
  words: ReadonlyMap<string, Word>;
  chunks: ReadonlyMap<string, Chunk>;
  texts?: Pick<LabTexts, 'pairSets'>;
  sentences?: readonly LexSentence[];
}

export interface FallingItem {
  id: string;
  cue: string;
  answer: string;
}

export const COMPOUNDS: readonly (readonly [string, string, string])[] = [
  ['foot', 'ball', 'futbol'],
  ['bed', 'room', 'yataq otağı'],
  ['bath', 'room', 'hamam'],
  ['class', 'room', 'sinif otağı'],
  ['air', 'port', 'hava limanı'],
  ['sun', 'glasses', 'günəş eynəyi'],
  ['tooth', 'brush', 'diş fırçası'],
  ['book', 'shop', 'kitab mağazası'],
  ['key', 'board', 'klaviatura'],
  ['note', 'book', 'dəftər'],
  ['pass', 'port', 'pasport'],
  ['black', 'board', 'lövhə'],
  ['week', 'end', 'həftə sonu'],
  ['every', 'day', 'hər gün'],
  ['birth', 'day', 'ad günü'],
  ['home', 'work', 'ev tapşırığı'],
];

const ARTICLE = /\b(a|an|the)\b/i;
const ARTICLES = ['a', 'an', 'the'] as const;

function lemmaOf(itemId: string): string {
  return itemId.split('#')[0]?.replace(/^w-/, '') ?? '';
}

function uniqueByItem(cards: readonly Card[]): Card[] {
  const seen = new Set<string>();
  return cards.filter((card) => {
    if (seen.has(card.itemId)) return false;
    seen.add(card.itemId);
    return true;
  });
}

function fresh(card: Card, cardKind: Card['cardKind'], stability = 0, state = 0): Card {
  return { ...card, cardKind, fsrs: { ...card.fsrs, state, stability } };
}

export function knownLemmas(cards: readonly Card[]): Set<string> {
  return new Set(
    cards
      .filter((card) => card.itemKind === 'word')
      .map((card) => lemmaOf(card.itemId).toLowerCase()),
  );
}

const CHOICE_TYPES: ReadonlySet<Exercise['type']> = new Set([
  'mcq-meaning',
  'mcq-reverse',
  'image-pick',
  'listen-pick',
  'cloze-choice',
  'minimal-pair',
]);

function viaReview(
  cards: Card[],
  input: KnownInput,
  rng: Rng,
  count: number,
  accept: (e: Exercise) => boolean,
) {
  const out: Exercise[] = [];
  for (const card of rng.shuffle(cards)) {
    const exercise = makeReviewExercise(card, input.sources, rng.fork(card.id));
    if (exercise && accept(exercise)) out.push(exercise);
    if (out.length >= count) break;
  }
  return out;
}

function speed(input: KnownInput, rng: Rng, count: number): Exercise[] {
  const cards = uniqueByItem(input.cards.filter((card) => card.itemKind !== 'grammar')).map(
    (card) =>
      fresh(
        card,
        card.itemKind === 'word' ? rng.pick(['recognition', 'recall'] as const) : 'recall',
      ),
  );
  return viaReview(cards, input, rng, count, (exercise) =>
    ['mcq-meaning', 'mcq-reverse', 'image-pick'].includes(exercise.type),
  );
}

function hunt(input: KnownInput, rng: Rng, count: number): Exercise[] {
  const cards = uniqueByItem(input.cards.filter((card) => card.itemKind === 'word')).map((card) =>
    fresh(card, 'listening'),
  );
  return viaReview(cards, input, rng, count, (exercise) => exercise.type === 'listen-pick');
}

function trap(input: KnownInput, rng: Rng, count: number): Exercise[] {
  const owned = uniqueByItem(input.cards.filter((entry) => entry.itemKind === 'word')).map(
    (card) => card.itemId,
  );
  const ownedSet = new Set(owned);
  const rest = [...input.words.values()]
    .filter((word) => word.falseFriend)
    .map((word) => `${word.id}#1`)
    .filter((id) => !ownedSet.has(id));
  const out: Exercise[] = [];
  for (const itemId of [...rng.shuffle(owned), ...rng.shuffle(rest)]) {
    const word = input.words.get(itemId.split('#')[0] ?? '');
    const found = input.sources.sense(itemId);
    if (!word?.falseFriend || !found) continue;
    const truth = found.sense.meaningAz[0] ?? '';
    const trapAz = word.falseFriend.trapAz;
    if (trapAz.replace(/[«»"]/g, '').trim().toLowerCase() === truth.toLowerCase()) continue;
    const others = input.sources
      .neighboursOf(itemId)
      .map((entry) => entry.meaningAz)
      .filter((value) => value !== truth && value !== trapAz && value !== '');
    const options = rng.shuffle([truth, trapAz, ...rng.sample([...new Set(others)], 2)]);
    if (options.length < 3 || truth === '') continue;
    out.push({
      id: `game-trap-${itemId}`,
      cefr: word.cefr,
      skill: 'vocabulary',
      strand: 'language',
      targets: [itemId],
      difficulty: 2,
      explainAz: word.falseFriend.noteAz,
      type: 'mcq-meaning',
      stem: { en: word.lemma },
      options,
      answer: options.indexOf(truth),
      wrongAz: { [String(options.indexOf(trapAz))]: word.falseFriend.noteAz },
    });
    if (out.length >= count) break;
  }
  return out;
}

function article(input: KnownInput, rng: Rng, count: number): Exercise[] {
  const sentences: { id: string; en: string; level: Exercise['cefr']; az: string }[] = [];
  for (const card of uniqueByItem(input.cards)) {
    const word = input.words.get(card.itemId.split('#')[0] ?? '');
    const chunk = input.chunks.get(card.itemId);
    for (const example of word?.senses.flatMap((sense) => sense.examples) ??
      chunk?.examples ??
      []) {
      if (ARTICLE.test(example.en)) {
        sentences.push({ id: example.id, en: example.en, level: card.level, az: example.az });
      }
    }
  }
  const out: Exercise[] = [];
  for (const entry of rng.shuffle(sentences)) {
    const match = ARTICLE.exec(entry.en);
    if (!match) continue;
    const found = match[0].toLowerCase();
    out.push({
      id: `game-article-${entry.id}`,
      cefr: entry.level,
      skill: 'grammar',
      strand: 'language',
      targets: [],
      difficulty: 2,
      explainAz: entry.az,
      errorTags: ['article'],
      type: 'cloze-choice',
      before: entry.en.slice(0, match.index),
      after: entry.en.slice(match.index + match[0].length),
      options: [...ARTICLES],
      answer: ARTICLES.indexOf(found as (typeof ARTICLES)[number]),
    });
    if (out.length >= count) break;
  }
  return out;
}

function lego(input: KnownInput, rng: Rng, count: number): Exercise[] {
  const known = knownLemmas(input.cards);
  const isKnown = ([first, second]: readonly [string, string, string]) =>
    known.has(`${first}${second}`) || (known.has(first) && known.has(second));
  const usable = [
    ...rng.shuffle(COMPOUNDS.filter(isKnown)),
    ...rng.shuffle(COMPOUNDS.filter((entry) => !isKnown(entry))),
  ];
  const seconds = [...new Set(COMPOUNDS.map(([, second]) => second))];
  return usable.slice(0, count).map(([first, second, az]) => {
    const options = rng.shuffle([
      second,
      ...rng.sample(
        seconds.filter((entry) => entry !== second),
        3,
      ),
    ]);
    return {
      id: `game-lego-${first}-${second}`,
      cefr: 'A1' as const,
      skill: 'vocabulary' as const,
      strand: 'language' as const,
      targets: [],
      difficulty: 2 as const,
      instructionAz: 'İki hissədən bir söz düzəlir. Sözü tamamla.',
      explainAz: `${first} + ${second} = ${first}${second}: ${az}.`,
      type: 'cloze-choice' as const,
      before: first,
      after: '',
      options,
      answer: options.indexOf(second),
    };
  });
}

function train(input: KnownInput, rng: Rng, count: number, seed: string): Exercise[] {
  const cards = uniqueByItem(input.cards.filter((card) => card.itemKind === 'chunk')).map((card) =>
    fresh(card, 'recall', 10, 2),
  );
  const out = viaReview(cards, input, rng, count, (exercise) => exercise.type === 'build-sentence');
  const pool = (input.sentences ?? []).filter((s) => {
    const n = s.en.split(/\s+/).length;
    return (s.c === 'A1' || s.c === 'A2') && n >= 3 && n <= 8 && !/[0-9"]/.test(s.en);
  });
  const need = count - out.length;
  return need > 0 ? [...out, ...buildSentenceTiles(rng.sample(pool, need), pool, seed)] : out;
}

function duel(input: KnownInput, rng: Rng, count: number, seed: string): Exercise[] {
  const known = knownLemmas(input.cards);
  const accept = (pair: readonly [string, string]) =>
    known.has(pair[0].toLowerCase()) && known.has(pair[1].toLowerCase());
  const build = (filter: (pair: readonly [string, string]) => boolean) => {
    const sets = (input.texts?.pairSets ?? [])
      .map((set) => ({ ...set, pairs: set.pairs.filter((pair) => filter([pair.a, pair.b])) }))
      .filter((set) => set.pairs.length > 0);
    return [...minimalPairSet(sets, count, seed), ...soundPairs('all', seed, count, filter)];
  };
  const strict = build(accept);
  return rng.sample(strict.length >= count ? strict : build(() => true), count);
}

export function buildChoiceItems(
  game: GameId,
  input: KnownInput,
  count: number,
  seed: string,
): Exercise[] {
  const rng = createRng(seed);
  switch (game) {
    case 'speed':
      return speed(input, rng, count);
    case 'hunt':
      return hunt(input, rng, count);
    case 'trap':
      return trap(input, rng, count);
    case 'article':
      return article(input, rng, count);
    case 'lego':
      return lego(input, rng, count);
    case 'train':
      return train(input, rng, count, seed);
    case 'duel':
      return duel(input, rng, count, seed);
    default:
      return [];
  }
}

export function buildFallingItems(input: KnownInput, count: number, seed: string): FallingItem[] {
  const rng = createRng(seed);
  const items: FallingItem[] = [];
  for (const card of uniqueByItem(input.cards.filter((entry) => entry.itemKind === 'word'))) {
    const found = input.sources.sense(card.itemId);
    const lemma = found?.word.lemma ?? '';
    const cue = found?.sense.meaningAz[0] ?? '';
    if (/^[A-Za-z]{3,10}$/.test(lemma) && cue !== '') {
      items.push({ id: card.itemId, cue, answer: lemma });
    }
  }
  return rng.sample(items, count);
}

export function isChoice(exercise: Exercise): boolean {
  return CHOICE_TYPES.has(exercise.type);
}

export interface GameItems {
  exercises: Exercise[];
  falling: FallingItem[];
}

export function buildGameItems(
  info: GameInfo,
  input: KnownInput,
  count: number,
  seed: string,
): GameItems {
  return info.mode === 'falling'
    ? { exercises: [], falling: buildFallingItems(input, count, seed) }
    : { exercises: buildChoiceItems(info.id, input, count, seed), falling: [] };
}

export function isPlayable(info: GameInfo, items: GameItems): boolean {
  return (info.mode === 'falling' ? items.falling.length : items.exercises.length) >= info.minItems;
}
