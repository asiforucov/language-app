import type { Exercise } from '@/data/schemas';
import type { Rng } from './rng';
import type { ExerciseType } from './taxonomy';

export interface SenseInfo {
  lemma: string;
  meaningAz: string;
}

export interface RetryPool {
  exercises: readonly Exercise[];
  sense(itemId: string): SenseInfo | undefined;
  neighbours(itemId: string): readonly SenseInfo[];
}

export const RETRY_SEPARATOR = '~';

export const SELF_RATED_TYPES: readonly ExerciseType[] = [
  'speak-aloud',
  'shadow',
  'timed-talk',
  'free-write',
];

export function baseExerciseId(id: string): string {
  const at = id.indexOf(RETRY_SEPARATOR);
  return at === -1 ? id : id.slice(0, at);
}

export function isSelfRated(type: ExerciseType): boolean {
  return SELF_RATED_TYPES.includes(type);
}

function carry(original: Exercise, id: string) {
  return {
    id,
    cefr: original.cefr,
    skill: original.skill,
    strand: original.strand,
    targets: original.targets,
    difficulty: original.difficulty,
    explainAz: original.explainAz,
    ...(original.errorTags ? { errorTags: original.errorTags } : {}),
  };
}

export function sentenceTokens(sentence: string): string[] {
  return sentence
    .replace(/[.?!,;:]/g, ' ')
    .split(/\s+/)
    .filter((part) => part.length > 0);
}

function wordTarget(original: Exercise, pool: RetryPool): { id: string; info: SenseInfo } | null {
  for (const target of original.targets) {
    const info = target.includes('#') ? pool.sense(target) : undefined;
    if (info) return { id: target, info };
  }
  return null;
}

function wordChoice(
  original: Exercise,
  pool: RetryPool,
  rng: Rng,
  id: string,
  direction: 'meaning' | 'reverse',
): Exercise | null {
  const target = wordTarget(original, pool);
  if (!target) return null;
  const pick = (read: (info: SenseInfo) => string): string[] => {
    const right = read(target.info);
    const others = [
      ...new Set(
        pool
          .neighbours(target.id)
          .map(read)
          .filter((value) => value !== right),
      ),
    ];
    return others.length < 2 ? [] : rng.shuffle([right, ...rng.sample(others, 3)]);
  };
  if (direction === 'reverse') {
    const options = pick((info) => info.lemma);
    if (options.length === 0) return null;
    return {
      ...carry(original, id),
      type: 'mcq-reverse',
      stem: { az: target.info.meaningAz },
      options,
      answer: options.indexOf(target.info.lemma),
    };
  }
  const options = pick((info) => info.meaningAz);
  if (options.length === 0) return null;
  return {
    ...carry(original, id),
    type: 'mcq-meaning',
    stem: { en: target.info.lemma },
    options,
    answer: options.indexOf(target.info.meaningAz),
  };
}

function fromTokens(
  original: Exercise,
  id: string,
  tokens: string[],
  az?: string,
): Exercise | null {
  if (tokens.length < 2) return null;
  return {
    ...carry(original, id),
    type: 'build-sentence',
    ...(az ? { az } : {}),
    tiles: tokens,
    distractors: [],
    accepted: [tokens],
  };
}

function synthesize(original: Exercise, pool: RetryPool, rng: Rng, id: string): Exercise | null {
  switch (original.type) {
    case 'mcq-meaning':
    case 'image-pick':
      return wordChoice(original, pool, rng, id, 'reverse');
    case 'mcq-reverse':
      return wordChoice(original, pool, rng, id, 'meaning');
    case 'listen-pick': {
      const tokens = sentenceTokens(original.audioText);
      if (tokens.length === 1) {
        return {
          ...carry(original, id),
          type: 'listen-type',
          audioText: original.audioText,
          accepted: [original.audioText],
        };
      }
      return fromTokens(original, id, tokens);
    }
    case 'listen-type': {
      const target = wordTarget(original, pool);
      if (!target) return fromTokens(original, id, sentenceTokens(original.audioText));
      const others = rng.sample(
        [...new Set(pool.neighbours(target.id).map((info) => info.lemma))].filter(
          (lemma) => lemma !== target.info.lemma,
        ),
        3,
      );
      if (others.length < 2) return null;
      const options = rng.shuffle([target.info.lemma, ...others]);
      return {
        ...carry(original, id),
        type: 'listen-pick',
        audioText: original.audioText,
        options,
        answer: options.indexOf(target.info.lemma),
      };
    }
    case 'cloze-choice': {
      const answer = original.options[original.answer];
      if (answer === undefined) return null;
      return {
        ...carry(original, id),
        type: 'cloze-type',
        before: original.before,
        after: original.after,
        accepted: [answer],
      };
    }
    case 'cloze-type': {
      const answer = original.accepted[0];
      if (answer === undefined) return null;
      return fromTokens(
        original,
        id,
        sentenceTokens(`${original.before}${answer}${original.after}`),
        original.az,
      );
    }
    case 'build-sentence': {
      const sequence = original.accepted[0];
      if (!sequence || sequence.length < 2) return null;
      return {
        ...carry(original, id),
        type: 'reorder',
        chunks: sequence,
        accepted: [sequence.map((_, index) => index)],
      };
    }
    case 'reorder':
      return fromTokens(original, id, [...original.chunks]);
    case 'translate-type': {
      const sentence = original.accepted[0];
      return sentence ? fromTokens(original, id, sentenceTokens(sentence), original.az) : null;
    }
    case 'error-correct':
      return {
        ...carry(original, id),
        type: 'error-spot',
        tokens: original.tokens,
        wrongIndex: original.wrongIndex,
      };
    case 'spell-scramble':
      return {
        ...carry(original, id),
        type: 'listen-type',
        audioText: original.word,
        accepted: [original.word],
      };
    case 'minimal-pair':
      return { ...original, id, target: original.target === 0 ? 1 : 0 };
    default:
      return null;
  }
}

function fromBank(original: Exercise, pool: RetryPool, used: ReadonlySet<string>): Exercise | null {
  const base = baseExerciseId(original.id);
  const candidates = pool.exercises.filter(
    (candidate) =>
      candidate.type !== original.type &&
      baseExerciseId(candidate.id) !== base &&
      candidate.type !== 'match-pairs' &&
      !isSelfRated(candidate.type) &&
      candidate.targets.some((target) => original.targets.includes(target)),
  );
  const tight = candidates.filter((candidate) =>
    candidate.targets.every((target) => original.targets.includes(target)),
  );
  const ranked = (tight.length > 0 ? tight : candidates).sort(
    (a, b) => Number(used.has(a.id)) - Number(used.has(b.id)),
  );
  return ranked[0] ?? null;
}

export function makeRetry(
  original: Exercise,
  pool: RetryPool,
  rng: Rng,
  used: ReadonlySet<string>,
  attempt: number,
): Exercise {
  const retryId = `${baseExerciseId(original.id)}${RETRY_SEPARATOR}r${attempt}`;
  return fromBank(original, pool, used) ?? synthesize(original, pool, rng, retryId) ?? original;
}
