import type { Card, Chunk, Exercise, Sense, Word } from '@/data/schemas';
import { sentenceTokens } from './retry-format';
import type { Rng } from './rng';
import { formatForStability, type ReviewFormat } from './srs';

export interface CustomSource {
  front: string;
  back: string;
  example?: string | undefined;
}

export interface ReviewSources {
  sense(itemId: string): { word: Word; sense: Sense } | undefined;
  chunk(itemId: string): Chunk | undefined;
  custom(itemId: string): CustomSource | undefined;
  neighboursOf(itemId: string): readonly { lemma: string; meaningAz: string; image?: string }[];
}

export const REVIEW_ID_PREFIX = 'rv-';

function frame(card: Card, itemId: string, id: string, difficulty: 1 | 2 | 3) {
  return {
    id,
    cefr: card.level,
    skill: 'vocabulary' as const,
    strand: 'language' as const,
    targets: [itemId],
    difficulty,
    explainAz: '',
  };
}

function options(right: string, others: readonly string[], rng: Rng): string[] {
  const unique = [...new Set(others.filter((value) => value !== right && value.trim() !== ''))];
  return rng.shuffle([right, ...rng.sample(unique, 3)]);
}

function cleanChunk(text: string): string {
  return text
    .replace(/\s*(\.\.\.|…)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wordExercise(
  card: Card,
  found: { word: Word; sense: Sense },
  sources: ReviewSources,
  format: ReviewFormat,
  rng: Rng,
): Exercise | null {
  const { word, sense } = found;
  const meaning = sense.meaningAz[0] ?? '';
  const near = sources.neighboursOf(card.itemId);
  const id = `${REVIEW_ID_PREFIX}${card.id}`;
  const explain = `${word.lemma}: ${sense.meaningAz.join(', ')}.`;
  const base = { ...frame(card, card.itemId, id, 1), explainAz: explain };

  if (card.cardKind === 'spelling') {
    if (/^[a-zA-Z'-]{3,}$/.test(word.lemma)) {
      return {
        ...base,
        difficulty: 2,
        skill: 'vocabulary',
        type: 'spell-scramble',
        word: word.lemma,
        errorTags: ['spelling'],
      };
    }
    return {
      ...base,
      difficulty: 2,
      skill: 'listening',
      type: 'listen-type',
      audioText: word.lemma,
      accepted: [word.lemma],
      errorTags: ['spelling'],
    };
  }
  if (card.cardKind === 'listening') {
    if (format === 'production') {
      return {
        ...base,
        difficulty: 3,
        skill: 'listening',
        type: 'listen-type',
        audioText: word.lemma,
        accepted: [word.lemma],
      };
    }
    const choices = options(
      word.lemma,
      near.map((entry) => entry.lemma),
      rng,
    );
    if (choices.length < 3) return null;
    return {
      ...base,
      difficulty: 2,
      skill: 'listening',
      type: 'listen-pick',
      audioText: word.lemma,
      options: choices,
      answer: choices.indexOf(word.lemma),
    };
  }
  if (card.cardKind === 'recall' && format === 'production') {
    return { ...base, difficulty: 3, type: 'translate-type', az: meaning, accepted: [word.lemma] };
  }
  if (card.cardKind === 'recall') {
    const choices = options(
      word.lemma,
      near.map((entry) => entry.lemma),
      rng,
    );
    if (choices.length < 3) return null;
    return {
      ...base,
      difficulty: 2,
      type: 'mcq-reverse',
      stem: { az: meaning },
      options: choices,
      answer: choices.indexOf(word.lemma),
    };
  }
  const pictures =
    word.image?.kind === 'emoji' ? near.filter((entry) => entry.image !== undefined) : [];
  if (word.image?.kind === 'emoji' && pictures.length >= 2 && rng.chance(0.5)) {
    const wrong = rng.sample(pictures, 3);
    const items = rng.shuffle([
      { image: word.image.value, altAz: word.image.altAz },
      ...wrong.map((entry) => ({ image: entry.image ?? '', altAz: entry.meaningAz })),
    ]);
    return {
      ...base,
      type: 'image-pick',
      stem: { en: word.lemma },
      options: items,
      answer: items.findIndex((entry) => entry.image === word.image?.value),
    };
  }
  const choices = options(
    meaning,
    near.map((entry) => entry.meaningAz),
    rng,
  );
  if (choices.length < 3) return null;
  return {
    ...base,
    type: 'mcq-meaning',
    stem: { en: word.lemma },
    options: choices,
    answer: choices.indexOf(meaning),
  };
}

function chunkExercise(
  card: Card,
  chunk: Chunk,
  sources: ReviewSources,
  format: ReviewFormat,
  rng: Rng,
): Exercise | null {
  const id = `${REVIEW_ID_PREFIX}${card.id}`;
  const text = cleanChunk(chunk.text);
  const base = { ...frame(card, card.itemId, id, 1), explainAz: `${text}: ${chunk.meaningAz}` };
  const example = chunk.examples[0];

  if (card.cardKind === 'cloze' && example) {
    const tokens = example.en.split(/\s+/);
    const candidates = tokens
      .map((raw, index) => ({ raw, index, core: raw.replace(/[.,!?;:]+$/, '') }))
      .filter((entry) => entry.index > 0 && /^[A-Za-z']{3,}$/.test(entry.core));
    const pick = candidates.length > 0 ? rng.pick(candidates) : null;
    if (pick) {
      const before = `${tokens.slice(0, pick.index).join(' ')} `;
      const trailing = pick.raw.slice(pick.core.length);
      const rest = tokens.slice(pick.index + 1).join(' ');
      const after = `${trailing}${rest === '' ? '' : ` ${rest}`}`;
      if (format === 'recognition') {
        const choices = options(
          pick.core,
          sources.neighboursOf(card.itemId).map((entry) => entry.lemma),
          rng,
        );
        if (choices.length >= 3) {
          return {
            ...base,
            difficulty: 2,
            type: 'cloze-choice',
            before,
            after,
            options: choices,
            answer: choices.indexOf(pick.core),
          };
        }
      }
      return {
        ...base,
        difficulty: 3,
        type: 'cloze-type',
        before,
        after,
        accepted: [pick.core],
        hintAz: example.az,
      };
    }
  }
  if (format === 'production' && example) {
    return {
      ...base,
      difficulty: 3,
      skill: 'speaking',
      type: 'translate-type',
      az: example.az,
      accepted: [example.en],
    };
  }
  if (format === 'recall') {
    const choices = options(
      text,
      sources.neighboursOf(card.itemId).map((entry) => entry.lemma),
      rng,
    );
    const tokens = sentenceTokens(text);
    if (tokens.length >= 2) {
      return {
        ...base,
        difficulty: 2,
        type: 'build-sentence',
        az: chunk.meaningAz,
        tiles: tokens,
        distractors: [],
        accepted: [tokens],
      };
    }
    if (choices.length >= 3) {
      return {
        ...base,
        difficulty: 2,
        type: 'mcq-reverse',
        stem: { az: chunk.meaningAz },
        options: choices,
        answer: choices.indexOf(text),
      };
    }
  }
  const meanings = sources.neighboursOf(card.itemId).map((entry) => entry.meaningAz);
  const choices = options(chunk.meaningAz, meanings, rng);
  if (choices.length < 3) {
    return { ...base, type: 'translate-type', az: chunk.meaningAz, accepted: [text] };
  }
  return {
    ...base,
    type: 'mcq-meaning',
    stem: { en: text },
    options: choices,
    answer: choices.indexOf(chunk.meaningAz),
  };
}

function customExercise(
  card: Card,
  item: CustomSource,
  sources: ReviewSources,
  format: ReviewFormat,
  rng: Rng,
): Exercise | null {
  const id = `${REVIEW_ID_PREFIX}${card.id}`;
  const base = { ...frame(card, card.itemId, id, 1), explainAz: `${item.front}: ${item.back}` };
  const near = sources.neighboursOf(card.itemId);
  const typed: Exercise = {
    ...base,
    difficulty: 3,
    type: 'translate-type',
    az: item.back,
    accepted: [item.front],
  };
  if (card.cardKind === 'recall') {
    const fronts = options(
      item.front,
      near.map((entry) => entry.lemma),
      rng,
    );
    if (format === 'production' || fronts.length < 3) return typed;
    return {
      ...base,
      difficulty: 2,
      type: 'mcq-reverse',
      stem: { az: item.back },
      options: fronts,
      answer: fronts.indexOf(item.front),
    };
  }
  const meanings = options(
    item.back,
    near.map((entry) => entry.meaningAz),
    rng,
  );
  if (meanings.length < 3) return typed;
  return {
    ...base,
    type: 'mcq-meaning',
    stem: { en: item.front },
    options: meanings,
    answer: meanings.indexOf(item.back),
  };
}

function sentenceExercise(
  card: Card,
  item: CustomSource,
  format: ReviewFormat,
  rng: Rng,
): Exercise | null {
  const id = `${REVIEW_ID_PREFIX}${card.id}`;
  const base = { ...frame(card, card.itemId, id, 2), explainAz: `${item.front}: ${item.back}` };
  const tokens = sentenceTokens(item.front);
  if (card.cardKind === 'cloze' || tokens.length < 2) {
    const raw = item.front.split(/\s+/);
    const candidates = raw
      .map((word, index) => ({ index, core: word.replace(/[.,!?;:]+$/, '') }))
      .filter((entry) => entry.index > 0 && /^[A-Za-z']{3,}$/.test(entry.core));
    const pick = candidates.length > 0 ? rng.pick(candidates) : null;
    if (!pick) return { ...base, type: 'translate-type', az: item.back, accepted: [item.front] };
    const before = `${raw.slice(0, pick.index).join(' ')} `;
    const trailing = (raw[pick.index] ?? '').slice(pick.core.length);
    const rest = raw.slice(pick.index + 1).join(' ');
    return {
      ...base,
      difficulty: 3,
      type: 'cloze-type',
      before,
      after: `${trailing}${rest === '' ? '' : ` ${rest}`}`,
      accepted: [pick.core],
      hintAz: item.back,
    };
  }
  if (format === 'production') {
    return {
      ...base,
      difficulty: 3,
      type: 'translate-type',
      az: item.back,
      accepted: [item.front],
    };
  }
  return {
    ...base,
    type: 'build-sentence',
    az: item.back,
    tiles: tokens,
    distractors: [],
    accepted: [tokens],
  };
}

export function makeReviewExercise(card: Card, sources: ReviewSources, rng: Rng): Exercise | null {
  const format = formatForStability(card);
  if (card.itemKind === 'word') {
    const found = sources.sense(card.itemId);
    return found ? wordExercise(card, found, sources, format, rng) : null;
  }
  if (card.itemKind === 'chunk') {
    const chunk = sources.chunk(card.itemId);
    return chunk ? chunkExercise(card, chunk, sources, format, rng) : null;
  }
  if (card.itemKind === 'custom' || card.itemKind === 'sentence') {
    const item = sources.custom(card.itemId);
    if (!item) return null;
    return card.itemKind === 'sentence'
      ? sentenceExercise(card, item, format, rng)
      : customExercise(card, item, sources, format, rng);
  }
  return null;
}
