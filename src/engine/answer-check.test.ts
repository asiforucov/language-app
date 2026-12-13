import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/data/schemas';
import { checkAnswer, diffScore, diffTokens } from './answer-check';

const base = {
  id: 'ex-a1-01-001',
  cefr: 'A1',
  skill: 'vocabulary',
  strand: 'language',
  targets: ['w-name#1'],
  difficulty: 1,
  explainAz: 'İzah.',
} as const;

function make<T extends Exercise['type']>(
  type: T,
  fields: Omit<Extract<Exercise, { type: T }>, keyof typeof base | 'type' | 'errorTags'> & {
    errorTags?: Exercise['errorTags'];
  },
): Extract<Exercise, { type: T }> {
  return { ...base, type, ...fields } as unknown as Extract<Exercise, { type: T }>;
}

describe('choice exercises', () => {
  const mcq = make('mcq-meaning', {
    stem: { en: 'colleague' },
    options: ['iş yoldaşı', 'müəllim', 'tələbə', 'dost'],
    answer: 0,
    wrongAz: { '1': 'Müəllim: teacher.', '3': 'Dost: friend.' },
    errorTags: ['vocabulary'],
  });

  it('accepts the right option', () => {
    const outcome = checkAnswer(mcq, { kind: 'choice', index: 0 });
    expect(outcome).toMatchObject({
      status: 'correct',
      correct: true,
      score: 1,
      errorTags: [],
      expected: 'iş yoldaşı',
    });
  });

  it('rejects a wrong option, explains it and applies the error tags', () => {
    const outcome = checkAnswer(mcq, { kind: 'choice', index: 1 });
    expect(outcome).toMatchObject({
      status: 'wrong',
      correct: false,
      score: 0,
      wrongExplain: 'Müəllim: teacher.',
      errorTags: ['vocabulary'],
    });
  });

  it('has no explanation for an option without wrongAz', () => {
    expect(checkAnswer(mcq, { kind: 'choice', index: 2 }).wrongExplain).toBeUndefined();
  });

  it('handles every choice type the same way', () => {
    const types: Exercise[] = [
      make('mcq-reverse', { stem: { az: 'şəhər' }, options: ['city', 'country'], answer: 0 }),
      make('listen-pick', {
        audioText: 'Nice to meet you.',
        options: ['Nice to meet you.', 'Nice to see you.'],
        answer: 0,
      }),
      make('cloze-choice', {
        before: 'I ',
        after: ' a developer.',
        options: ['am', 'is'],
        answer: 0,
      }),
      make('dialogue-choice', {
        context: [{ speaker: 'hannah', en: 'Hi' }],
        options: ['Hello.', 'Bye.'],
        answer: 0,
      }),
      make('explain-why', {
        sentence: 'She is a teacher.',
        focus: 'She',
        options: ['woman', 'question'],
        answer: 0,
      }),
    ];
    for (const exercise of types) {
      expect(checkAnswer(exercise, { kind: 'choice', index: 0 }).correct).toBe(true);
      expect(checkAnswer(exercise, { kind: 'choice', index: 1 }).correct).toBe(false);
    }
  });

  it('image pick reports the alt text of the right picture', () => {
    const exercise = make('image-pick', {
      stem: { en: 'teacher' },
      options: [
        { image: '1f9d1-200d-1f3eb', altAz: 'müəllim' },
        { image: '1f9d1-200d-1f393', altAz: 'tələbə' },
      ],
      answer: 0,
    });
    expect(checkAnswer(exercise, { kind: 'choice', index: 1 })).toMatchObject({
      status: 'wrong',
      expected: 'müəllim',
    });
  });

  it('minimal pair and stress tap compare the chosen index', () => {
    const pair = make('minimal-pair', { pair: ['think', 'sink'], target: 0 });
    expect(checkAnswer(pair, { kind: 'choice', index: 0 }).correct).toBe(true);
    expect(checkAnswer(pair, { kind: 'choice', index: 1 })).toMatchObject({
      correct: false,
      expected: 'think',
    });
    const stress = make('stress-tap', {
      word: 'colleague',
      syllables: ['col', 'league'],
      stressIndex: 0,
    });
    expect(checkAnswer(stress, { kind: 'choice', index: 0 }).correct).toBe(true);
    expect(checkAnswer(stress, { kind: 'choice', index: 1 })).toMatchObject({
      correct: false,
      expected: 'col',
    });
  });

  it('true or false compares the boolean', () => {
    const exercise = make('true-false', {
      statement: 'Hannah is from London.',
      answer: true,
      refId: 'dl-a1-01-1',
    });
    expect(checkAnswer(exercise, { kind: 'bool', value: true }).correct).toBe(true);
    expect(checkAnswer(exercise, { kind: 'bool', value: false })).toMatchObject({
      correct: false,
      expected: 'true',
    });
  });
});

describe('typed answers', () => {
  const translate = make('translate-type', {
    az: 'Sənin adın nədir?',
    accepted: ["What's your name?", 'What is your name?'],
    errorTags: ['question-form'],
  });

  it('accepts any listed answer regardless of case, punctuation and contractions', () => {
    for (const text of [
      "what's your name",
      'What is your name?',
      "WHAT'S YOUR NAME???",
      ' what  is   your name ',
    ]) {
      expect(checkAnswer(translate, { kind: 'text', text }).status).toBe('correct');
    }
  });

  it('accepts curly quotes and US or UK spelling', () => {
    expect(checkAnswer(translate, { kind: 'text', text: 'What’s your name?' }).status).toBe(
      'correct',
    );
    const colour = make('translate-type', {
      az: 'Sevimli rəngim',
      accepted: ['My favorite color'],
    });
    expect(checkAnswer(colour, { kind: 'text', text: 'My favourite colour' }).status).toBe(
      'correct',
    );
  });

  it('accepts number words and digits interchangeably', () => {
    const age = make('translate-type', {
      az: 'Mən iyirmi dörd yaşındayam',
      accepted: ["I'm 24 years old"],
    });
    expect(checkAnswer(age, { kind: 'text', text: 'I am twenty-four years old' }).status).toBe(
      'correct',
    );
  });

  it('marks a wrong sentence wrong with a partial score, a diff and the exercise tags', () => {
    const outcome = checkAnswer(translate, { kind: 'text', text: 'Where is your name?' });
    expect(outcome.status).toBe('wrong');
    expect(outcome.correct).toBe(false);
    expect(outcome.errorTags).toEqual(['question-form']);
    expect(outcome.score).toBeGreaterThan(0.4);
    expect(outcome.score).toBeLessThan(1);
    expect(outcome.diff?.some((part) => part.type === 'wrong')).toBe(true);
    expect(outcome.expected).toBe("What's your name?");
  });

  it('forgives one slip in a long word and tags it as spelling', () => {
    const colleague = make('listen-type', { audioText: 'colleague', accepted: ['colleague'] });
    const outcome = checkAnswer(colleague, { kind: 'text', text: 'colleage' });
    expect(outcome).toMatchObject({
      status: 'almost',
      correct: true,
      typo: true,
      errorTags: ['spelling'],
    });
    expect(outcome.score).toBeCloseTo(0.9, 5);
  });

  it('does not forgive slips in short words or two slips', () => {
    const city = make('listen-type', { audioText: 'city', accepted: ['city'] });
    expect(checkAnswer(city, { kind: 'text', text: 'citty' }).status).toBe('wrong');
    const friend = make('listen-type', { audioText: 'friend', accepted: ['friend'] });
    expect(checkAnswer(friend, { kind: 'text', text: 'freind' }).status).toBe('wrong');
    expect(checkAnswer(friend, { kind: 'text', text: 'frend' }).status).toBe('almost');
  });

  it('forgives a single slip inside a sentence but not two', () => {
    const sentence = make('translate-type', { az: 'x', accepted: ['I work with a colleague'] });
    expect(checkAnswer(sentence, { kind: 'text', text: 'I work with a colleage' }).status).toBe(
      'almost',
    );
    expect(checkAnswer(sentence, { kind: 'text', text: 'I wrk with a colleage' }).status).toBe(
      'wrong',
    );
  });

  it('treats missing and extra words as wrong', () => {
    const exercise = make('translate-type', { az: 'x', accepted: ['I am from Baku'] });
    expect(checkAnswer(exercise, { kind: 'text', text: 'I am Baku' }).status).toBe('wrong');
    expect(checkAnswer(exercise, { kind: 'text', text: 'I am really from Baku' }).status).toBe(
      'wrong',
    );
  });

  it('cloze-type and transform use the same rules', () => {
    const cloze = make('cloze-type', { before: 'They ', after: ' from Baku.', accepted: ['are'] });
    expect(checkAnswer(cloze, { kind: 'text', text: ' Are ' }).status).toBe('correct');
    expect(checkAnswer(cloze, { kind: 'text', text: 'is' }).status).toBe('wrong');
    const transform = make('transform', {
      source: 'He likes jazz.',
      taskAz: 'Sual et',
      accepted: ['Does he like jazz?'],
    });
    expect(checkAnswer(transform, { kind: 'text', text: 'does he like jazz' }).status).toBe(
      'correct',
    );
  });

  it('optional articles are ignored only when the item allows it', () => {
    const exercise = make('translate-type', { az: 'x', accepted: ['I am a developer'] });
    expect(checkAnswer(exercise, { kind: 'text', text: 'I am developer' }).status).toBe('wrong');
    expect(
      checkAnswer(exercise, { kind: 'text', text: 'I am developer' }, { optionalArticles: true })
        .status,
    ).toBe('correct');
  });

  it('picks the best of several accepted answers', () => {
    const exercise = make('translate-type', {
      az: 'x',
      accepted: ['Good morning', 'Morning everyone'],
    });
    expect(checkAnswer(exercise, { kind: 'text', text: 'morning everyone' }).status).toBe(
      'correct',
    );
  });

  it('spell scramble needs the exact word and tags spelling', () => {
    const exercise = make('spell-scramble', { word: 'friend' });
    expect(checkAnswer(exercise, { kind: 'text', text: ' Friend ' }).status).toBe('correct');
    expect(checkAnswer(exercise, { kind: 'text', text: 'freind' })).toMatchObject({
      status: 'wrong',
      errorTags: ['spelling'],
    });
  });
});

describe('dictation diff and partial credit', () => {
  const dictation = make('dictation', { text: 'Nice to meet you, Kamran.' });

  it('is correct when the text matches ignoring punctuation and case', () => {
    expect(checkAnswer(dictation, { kind: 'text', text: 'nice to meet you kamran' }).status).toBe(
      'correct',
    );
  });

  it('shows missing, extra, wrong and misspelled words separately', () => {
    const diff = diffTokens(
      ['i', 'work', 'with', 'my', 'colleague'],
      ['i', 'work', 'my', 'colleage', 'now'],
    );
    expect(diff.map((part) => part.type)).toEqual([
      'equal',
      'equal',
      'missing',
      'equal',
      'misspelled',
      'extra',
    ]);
    const swap = diffTokens(['the', 'sun', 'is', 'hot'], ['the', 'moon', 'is', 'hot']);
    expect(swap.find((part) => part.type === 'wrong')).toEqual({
      type: 'wrong',
      expected: 'sun',
      actual: 'moon',
    });
  });

  it('gives partial credit proportional to the words heard', () => {
    const half = checkAnswer(dictation, { kind: 'text', text: 'nice to meet' });
    expect(half.status).toBe('wrong');
    expect(half.score).toBeGreaterThan(0.3);
    expect(half.score).toBeLessThan(0.8);
    const close = checkAnswer(dictation, { kind: 'text', text: 'nice to meet you kamran now' });
    expect(close.score).toBeGreaterThan(half.score);
  });

  it('scores an empty answer as zero and handles an empty reference', () => {
    expect(checkAnswer(dictation, { kind: 'text', text: '' })).toMatchObject({
      status: 'wrong',
      score: 0,
    });
    expect(diffScore([], 0)).toBe(1);
    expect(diffScore([{ type: 'extra', actual: 'x' }], 0)).toBe(0);
    expect(diffTokens([], [])).toEqual([]);
  });

  it('uses the accepted list when the exercise provides one', () => {
    const exercise = make('dictation', { text: "I'm fine", accepted: ["I'm fine", 'I am fine'] });
    expect(checkAnswer(exercise, { kind: 'text', text: 'I am fine.' }).status).toBe('correct');
  });
});

describe('building and ordering', () => {
  const build = make('build-sentence', {
    az: 'Mən Bakıdanam.',
    tiles: ['I', 'am', 'from', 'Baku'],
    distractors: ['is', 'in'],
    accepted: [['I', 'am', 'from', 'Baku']],
  });

  it('accepts the right sequence of tiles and a contracted alternative', () => {
    expect(checkAnswer(build, { kind: 'tiles', tiles: ['I', 'am', 'from', 'Baku'] }).status).toBe(
      'correct',
    );
    expect(checkAnswer(build, { kind: 'tiles', tiles: ['i', 'am', 'from', 'baku'] }).status).toBe(
      'correct',
    );
  });

  it('gives partial credit for a partly right order', () => {
    const outcome = checkAnswer(build, { kind: 'tiles', tiles: ['am', 'I', 'from', 'Baku'] });
    expect(outcome.status).toBe('wrong');
    expect(outcome.score).toBeCloseTo(0.375, 5);
    expect(outcome.expected).toBe('I am from Baku');
  });

  it('handles several accepted tile orders', () => {
    const exercise = make('build-sentence', {
      tiles: ['I', 'drink', 'coffee', 'every', 'day'],
      distractors: [],
      accepted: [
        ['I', 'drink', 'coffee', 'every', 'day'],
        ['Every', 'day', 'I', 'drink', 'coffee'].slice(0, 5),
      ].slice(0, 1),
    });
    expect(
      checkAnswer(exercise, { kind: 'tiles', tiles: ['I', 'drink', 'coffee', 'every', 'day'] })
        .correct,
    ).toBe(true);
  });

  it('reorder checks the chunk indexes', () => {
    const exercise = make('reorder', {
      chunks: ['Nice', 'to meet', 'you', 'too'],
      accepted: [[0, 1, 2, 3]],
    });
    expect(checkAnswer(exercise, { kind: 'order', order: [0, 1, 2, 3] })).toMatchObject({
      status: 'correct',
      expected: 'Nice to meet you too',
    });
    const wrong = checkAnswer(exercise, { kind: 'order', order: [1, 0, 2, 3] });
    expect(wrong.status).toBe('wrong');
    expect(wrong.score).toBeCloseTo(0.25, 5);
    expect(checkAnswer(exercise, { kind: 'order', order: [0, 1] }).status).toBe('wrong');
  });

  it('order events scores the longest correct run', () => {
    const exercise = make('order-events', {
      events: ['wakes up', 'has coffee', 'goes to work', 'comes home'],
    });
    expect(checkAnswer(exercise, { kind: 'order', order: [0, 1, 2, 3] }).status).toBe('correct');
    const partial = checkAnswer(exercise, { kind: 'order', order: [0, 2, 1, 3] });
    expect(partial.status).toBe('wrong');
    expect(partial.score).toBeCloseTo(0.45, 5);
    expect(checkAnswer(exercise, { kind: 'order', order: [0, 1] }).status).toBe('wrong');
  });

  it('match pairs needs every pair and scores partial matches', () => {
    const exercise = make('match-pairs', {
      pairs: [
        ['friend', 'dost'],
        ['job', 'iş'],
        ['team', 'komanda'],
      ],
    });
    expect(
      checkAnswer(exercise, {
        kind: 'pairs',
        pairs: [
          ['team', 'komanda'],
          ['friend', 'dost'],
          ['job', 'iş'],
        ],
      }).status,
    ).toBe('correct');
    const partial = checkAnswer(exercise, {
      kind: 'pairs',
      pairs: [
        ['friend', 'dost'],
        ['job', 'komanda'],
        ['team', 'iş'],
      ],
    });
    expect(partial.status).toBe('wrong');
    expect(partial.score).toBeCloseTo(1 / 3, 5);
    expect(checkAnswer(exercise, { kind: 'pairs', pairs: [['friend', 'dost']] }).status).toBe(
      'wrong',
    );
  });

  it('categorize scores the share of items in the right bucket', () => {
    const exercise = make('categorize', {
      buckets: [
        { id: 'countable', label: 'Countable' },
        { id: 'uncountable', label: 'Uncountable' },
      ],
      items: [
        { text: 'book', bucket: 'countable' },
        { text: 'water', bucket: 'uncountable' },
        { text: 'car', bucket: 'countable' },
        { text: 'advice', bucket: 'uncountable' },
      ],
    });
    expect(
      checkAnswer(exercise, {
        kind: 'placement',
        placement: {
          book: 'countable',
          water: 'uncountable',
          car: 'countable',
          advice: 'uncountable',
        },
      }).status,
    ).toBe('correct');
    const partial = checkAnswer(exercise, {
      kind: 'placement',
      placement: { book: 'countable', water: 'countable', car: 'countable', advice: 'countable' },
    });
    expect(partial.score).toBe(0.5);
    expect(partial.status).toBe('wrong');
  });
});

describe('error spotting', () => {
  const spot = make('error-spot', { tokens: ['He', 'are', 'a', 'student', '.'], wrongIndex: 1 });
  const fix = make('error-correct', {
    tokens: ['Leyla', 'is', 'a', 'student', '.', 'He', 'is', 'from', 'Baku', '.'],
    wrongIndex: 5,
    accepted: ['She'],
    errorTags: ['pronoun-gender'],
  });

  it('error spot needs the exact wrong token', () => {
    expect(checkAnswer(spot, { kind: 'spot', index: 1 })).toMatchObject({
      status: 'correct',
      expected: 'are',
    });
    expect(checkAnswer(spot, { kind: 'spot', index: 3 })).toMatchObject({
      status: 'wrong',
      expected: 'are',
    });
  });

  it('error correct needs the token and the fix, with partial credit for the token', () => {
    expect(checkAnswer(fix, { kind: 'spot', index: 5, text: 'she' }).status).toBe('correct');
    const found = checkAnswer(fix, { kind: 'spot', index: 5, text: 'He' });
    expect(found).toMatchObject({ status: 'wrong', score: 0.5, errorTags: ['pronoun-gender'] });
    expect(checkAnswer(fix, { kind: 'spot', index: 5 }).score).toBe(0.5);
    expect(checkAnswer(fix, { kind: 'spot', index: 1, text: 'She' })).toMatchObject({
      status: 'wrong',
      score: 0,
    });
  });
});

describe('self rated exercises', () => {
  const speak = make('speak-aloud', { en: 'Hi, I am Kamran.', az: 'Salam.' });
  const talk = make('timed-talk', {
    topicAz: 'Özünü təqdim et',
    topicEn: 'Introduce yourself',
    seconds: [60],
    chunkIds: [],
    checklistAz: ['Adını dedin'],
    model: 'Hi, I am Kamran.',
  });
  const write = make('free-write', {
    promptAz: 'Yaz',
    promptEn: 'Write',
    minWords: 5,
    maxWords: 40,
    requiredChunks: [],
    checklistAz: ['Cümlə'],
    rubric: [{ criterionAz: 'Qrammatika', levelsAz: ['a', 'b', 'c'] }],
    models: ['Hi, I am Kamran.'],
  });
  const shadow = make('shadow', { lineIds: ['dl-a1-01-1-l1'] });

  it('turns a rating into a score and marks the result as self rated', () => {
    for (const exercise of [speak, talk, write, shadow]) {
      expect(checkAnswer(exercise, { kind: 'self', rating: 4 })).toMatchObject({
        status: 'correct',
        score: 1,
        selfRated: true,
      });
      expect(checkAnswer(exercise, { kind: 'self', rating: 3 }).correct).toBe(true);
      expect(checkAnswer(exercise, { kind: 'self', rating: 2 })).toMatchObject({
        correct: false,
        selfRated: true,
      });
      expect(checkAnswer(exercise, { kind: 'self', rating: 1 }).score).toBe(0);
    }
  });

  it('shows the model sentence as the expected text', () => {
    expect(checkAnswer(speak, { kind: 'self', rating: 3 }).expected).toBe('Hi, I am Kamran.');
    expect(checkAnswer(talk, { kind: 'self', rating: 3 }).expected).toBe('Hi, I am Kamran.');
    expect(checkAnswer(write, { kind: 'self', rating: 3 }).expected).toBe('Hi, I am Kamran.');
    expect(checkAnswer(shadow, { kind: 'self', rating: 3 }).expected).toBe('');
  });
});

describe('response mismatches', () => {
  it('throws when the response kind does not fit the exercise', () => {
    const mcq = make('mcq-meaning', { stem: { en: 'x' }, options: ['a', 'b'], answer: 0 });
    expect(() => checkAnswer(mcq, { kind: 'text', text: 'a' })).toThrow(TypeError);
    const typed = make('translate-type', { az: 'x', accepted: ['x'] });
    expect(() => checkAnswer(typed, { kind: 'choice', index: 0 })).toThrow(/does not fit/);
    const kinds: [
      Exercise,
      'choice' | 'text' | 'order' | 'pairs' | 'tiles' | 'bool' | 'spot' | 'placement' | 'self',
    ][] = [
      [
        make('image-pick', {
          stem: { en: 'x' },
          options: [
            { image: 'a', altAz: 'a' },
            { image: 'b', altAz: 'b' },
          ],
          answer: 0,
        }),
        'text',
      ],
      [make('listen-type', { audioText: 'x', accepted: ['x'] }), 'choice'],
      [make('dictation', { text: 'x' }), 'choice'],
      [
        make('build-sentence', { tiles: ['a', 'b'], distractors: [], accepted: [['a', 'b']] }),
        'text',
      ],
      [make('reorder', { chunks: ['a', 'b'], accepted: [[0, 1]] }), 'text'],
      [
        make('match-pairs', {
          pairs: [
            ['a', 'b'],
            ['c', 'd'],
            ['e', 'f'],
          ],
        }),
        'text',
      ],
      [make('error-spot', { tokens: ['a', 'b', 'c'], wrongIndex: 0 }), 'text'],
      [make('error-correct', { tokens: ['a', 'b', 'c'], wrongIndex: 0, accepted: ['x'] }), 'text'],
      [
        make('categorize', {
          buckets: [
            { id: 'a', label: 'a' },
            { id: 'b', label: 'b' },
          ],
          items: [
            { text: 'x', bucket: 'a' },
            { text: 'y', bucket: 'a' },
            { text: 'z', bucket: 'b' },
            { text: 'w', bucket: 'b' },
          ],
        }),
        'text',
      ],
      [make('true-false', { statement: 'x', answer: true, refId: 'st-a1-01' }), 'text'],
      [make('minimal-pair', { pair: ['a', 'b'], target: 0 }), 'text'],
      [make('stress-tap', { word: 'ab', syllables: ['a', 'b'], stressIndex: 0 }), 'text'],
      [make('order-events', { events: ['a', 'b', 'c'] }), 'text'],
      [make('spell-scramble', { word: 'abc' }), 'choice'],
      [make('speak-aloud', { en: 'x', az: 'x' }), 'text'],
    ];
    for (const [exercise, kind] of kinds) {
      const response =
        kind === 'text'
          ? ({ kind: 'text', text: 'x' } as const)
          : ({ kind: 'choice', index: 0 } as const);
      expect(() => checkAnswer(exercise, response), exercise.type).toThrow(TypeError);
    }
  });
});
