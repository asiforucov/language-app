import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/data/schemas';
import {
  baseExerciseId,
  isSelfRated,
  makeRetry,
  sentenceTokens,
  type RetryPool,
} from './retry-format';
import { createRng } from './rng';

type Difficulty = 1 | 2 | 3 | 4 | 5;

const common = {
  cefr: 'A1',
  skill: 'vocabulary',
  strand: 'language',
  explainAz: 'Qısa izah.',
} as const;

function exercise(
  id: string,
  fields: Record<string, unknown>,
  difficulty: Difficulty = 1,
): Exercise {
  return { ...common, id, difficulty, ...fields } as Exercise;
}

const SENSES = {
  'w-door#1': { lemma: 'door', meaningAz: 'qapı' },
  'w-key#1': { lemma: 'key', meaningAz: 'açar' },
  'w-book#1': { lemma: 'book', meaningAz: 'kitab' },
  'w-sun#1': { lemma: 'sun', meaningAz: 'günəş' },
  'w-cat#1': { lemma: 'cat', meaningAz: 'pişik' },
};

function pool(exercises: Exercise[] = []): RetryPool {
  return {
    exercises,
    sense: (id) => SENSES[id as keyof typeof SENSES],
    neighbours: () => Object.values(SENSES),
  };
}

const rng = () => createRng('retry');
const none = new Set<string>();

const mcqMeaning = exercise('ex-a1-01-001', {
  type: 'mcq-meaning',
  targets: ['w-door#1'],
  stem: { en: 'door' },
  options: ['qapı', 'açar', 'kitab', 'günəş'],
  answer: 0,
});

describe('helpers', () => {
  it('strips the retry suffix and knows the self rated types', () => {
    expect(baseExerciseId('ex-a1-01-001~r2')).toBe('ex-a1-01-001');
    expect(baseExerciseId('ex-a1-01-001')).toBe('ex-a1-01-001');
    expect(isSelfRated('speak-aloud')).toBe(true);
    expect(isSelfRated('mcq-meaning')).toBe(false);
  });

  it('splits a sentence into tiles without punctuation', () => {
    expect(sentenceTokens("I'm from Baku.")).toEqual(["I'm", 'from', 'Baku']);
    expect(sentenceTokens('Where are you from?')).toEqual(['Where', 'are', 'you', 'from']);
  });
});

describe('choosing another format', () => {
  it('prefers another exercise of the unit that targets the same item', () => {
    const typed = exercise('ex-a1-01-009', {
      type: 'listen-type',
      targets: ['w-door#1'],
      audioText: 'door',
      accepted: ['door'],
    });
    const retry = makeRetry(mcqMeaning, pool([mcqMeaning, typed]), rng(), none, 1);
    expect(retry.id).toBe('ex-a1-01-009');
    expect(retry.type).toBe('listen-type');
  });

  it('skips match-pairs and self rated candidates', () => {
    const pairs = exercise('ex-a1-01-010', {
      type: 'match-pairs',
      targets: ['w-door#1'],
      pairs: [
        ['door', 'qapı'],
        ['key', 'açar'],
        ['book', 'kitab'],
      ],
    });
    const speak = exercise('ex-a1-01-011', {
      type: 'speak-aloud',
      targets: ['w-door#1'],
      en: 'Open the door.',
      az: 'Qapını aç.',
    });
    const retry = makeRetry(mcqMeaning, pool([mcqMeaning, pairs, speak]), rng(), none, 1);
    expect(retry.type).toBe('mcq-reverse');
    expect(retry.id).toBe('ex-a1-01-001~r1');
  });

  it('prefers an exercise that is not yet used in the lesson', () => {
    const first = exercise('ex-a1-01-020', {
      type: 'listen-type',
      targets: ['w-door#1'],
      audioText: 'door',
      accepted: ['door'],
    });
    const second = exercise('ex-a1-01-021', {
      type: 'spell-scramble',
      targets: ['w-door#1'],
      word: 'door',
    });
    const retry = makeRetry(
      mcqMeaning,
      pool([mcqMeaning, first, second]),
      rng(),
      new Set(['ex-a1-01-020']),
      1,
    );
    expect(retry.id).toBe('ex-a1-01-021');
  });
});

describe('synthesised formats', () => {
  it('turns a meaning question into the reverse one with the right answer', () => {
    const retry = makeRetry(mcqMeaning, pool(), rng(), none, 1);
    expect(retry.type).toBe('mcq-reverse');
    if (retry.type !== 'mcq-reverse') return;
    expect(retry.stem.az).toBe('qapı');
    expect(retry.options[retry.answer]).toBe('door');
    expect(new Set(retry.options).size).toBe(retry.options.length);
  });

  it('turns the reverse question and the picture question into the other directions', () => {
    const reverse = exercise('ex-a1-01-002', {
      type: 'mcq-reverse',
      targets: ['w-key#1'],
      stem: { az: 'açar' },
      options: ['key', 'door', 'book', 'sun'],
      answer: 0,
    });
    const meaning = makeRetry(reverse, pool(), rng(), none, 1);
    expect(meaning.type).toBe('mcq-meaning');
    if (meaning.type === 'mcq-meaning') expect(meaning.options[meaning.answer]).toBe('açar');
    const picture = exercise('ex-a1-01-003', {
      type: 'image-pick',
      targets: ['w-book#1'],
      stem: { en: 'book' },
      options: [
        { image: '1f4d6', altAz: 'kitab' },
        { image: '1f511', altAz: 'açar' },
      ],
      answer: 0,
    });
    expect(makeRetry(picture, pool(), rng(), none, 1).type).toBe('mcq-reverse');
  });

  it('returns the original when a word question has no neighbours to use', () => {
    const lonely: RetryPool = {
      exercises: [],
      sense: (id) => pool().sense(id),
      neighbours: () => [],
    };
    expect(makeRetry(mcqMeaning, lonely, rng(), none, 1)).toBe(mcqMeaning);
  });

  it('turns a cloze choice into typing the missing word', () => {
    const choice = exercise('ex-a1-01-004', {
      type: 'cloze-choice',
      targets: ['g-a1-be-present'],
      before: 'I ',
      after: ' a developer.',
      options: ['am', 'is', 'are'],
      answer: 0,
    });
    const retry = makeRetry(choice, pool(), rng(), none, 1);
    expect(retry.type).toBe('cloze-type');
    if (retry.type === 'cloze-type') expect(retry.accepted).toEqual(['am']);
  });

  it('turns typing a gap into building the whole sentence', () => {
    const typed = exercise('ex-a1-01-005', {
      type: 'cloze-type',
      targets: ['g-a1-be-present'],
      before: 'They ',
      after: ' from Baku.',
      accepted: ['are'],
      az: 'Onlar Bakıdandır.',
    });
    const retry = makeRetry(typed, pool(), rng(), none, 1);
    expect(retry.type).toBe('build-sentence');
    if (retry.type === 'build-sentence') {
      expect(retry.tiles).toEqual(['They', 'are', 'from', 'Baku']);
      expect(retry.accepted).toEqual([['They', 'are', 'from', 'Baku']]);
      expect(retry.az).toBe('Onlar Bakıdandır.');
    }
  });

  it('swaps building a sentence and ordering chunks', () => {
    const build = exercise('ex-a1-01-006', {
      type: 'build-sentence',
      targets: ['ch-im-from'],
      tiles: ['I', 'am', 'from', 'Baku'],
      distractors: ['is'],
      accepted: [['I', 'am', 'from', 'Baku']],
    });
    const reordered = makeRetry(build, pool(), rng(), none, 1);
    expect(reordered.type).toBe('reorder');
    if (reordered.type === 'reorder') expect(reordered.accepted).toEqual([[0, 1, 2, 3]]);
    const back = makeRetry(reordered, pool(), rng(), none, 2);
    expect(back.type).toBe('build-sentence');
  });

  it('turns translating into building and a correction into spotting', () => {
    const translate = exercise('ex-a1-01-007', {
      type: 'translate-type',
      targets: ['ch-im-from'],
      az: 'Mən Bakıdanam.',
      accepted: ["I'm from Baku."],
    });
    const built = makeRetry(translate, pool(), rng(), none, 1);
    expect(built.type).toBe('build-sentence');
    const correct = exercise('ex-a1-01-008', {
      type: 'error-correct',
      targets: ['g-a1-subject-pronouns'],
      tokens: ['She', 'are', 'a', 'student'],
      wrongIndex: 1,
      accepted: ['is'],
    });
    const spotted = makeRetry(correct, pool(), rng(), none, 1);
    expect(spotted.type).toBe('error-spot');
  });

  it('turns spelling into typing what you hear and listening into picking', () => {
    const spell = exercise('ex-a1-01-012', {
      type: 'spell-scramble',
      targets: ['w-door#1'],
      word: 'door',
    });
    expect(makeRetry(spell, pool(), rng(), none, 1).type).toBe('listen-type');
    const type = exercise('ex-a1-01-013', {
      type: 'listen-type',
      targets: ['w-key#1'],
      audioText: 'key',
      accepted: ['key'],
    });
    const picked = makeRetry(type, pool(), rng(), none, 1);
    expect(picked.type).toBe('listen-pick');
    if (picked.type === 'listen-pick') expect(picked.options[picked.answer]).toBe('key');
    const phrase = exercise('ex-a1-01-014', {
      type: 'listen-pick',
      targets: ['ch-nice-to-meet-you'],
      audioText: 'Nice to meet you.',
      options: ['Nice to meet you.', 'Nice to see you.'],
      answer: 0,
    });
    expect(makeRetry(phrase, pool(), rng(), none, 1).type).toBe('build-sentence');
    const single = exercise('ex-a1-01-015', {
      type: 'listen-pick',
      targets: ['w-sun#1'],
      audioText: 'sun',
      options: ['sun', 'son'],
      answer: 0,
    });
    expect(makeRetry(single, pool(), rng(), none, 1).type).toBe('listen-type');
  });

  it('plays the other word of a minimal pair', () => {
    const pair = exercise('ex-a1-01-016', {
      type: 'minimal-pair',
      targets: ['w-cat#1'],
      pair: ['ship', 'sheep'],
      target: 0,
    });
    const retry = makeRetry(pair, pool(), rng(), none, 1);
    expect(retry.type).toBe('minimal-pair');
    if (retry.type === 'minimal-pair') expect(retry.target).toBe(1);
  });

  it('asks the same question again when no other format exists', () => {
    const stress = exercise('ex-a1-01-017', {
      type: 'stress-tap',
      targets: ['w-door#1'],
      word: 'colleague',
      syllables: ['col', 'league'],
      stressIndex: 0,
    });
    expect(makeRetry(stress, pool(), rng(), none, 1)).toBe(stress);
  });
});
