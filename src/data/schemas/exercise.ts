import { z } from '@/lib/zod';
import { EXERCISE_TYPES } from '@/engine/taxonomy';
import {
  cefrSchema,
  characterSchema,
  chunkId,
  errorTagSchema,
  exerciseId,
  idSchema,
  itemId,
  skillSchema,
  strandSchema,
  text,
  unique,
} from './common';

const base = {
  id: exerciseId,
  cefr: cefrSchema,
  skill: skillSchema,
  strand: strandSchema,
  targets: z.array(itemId).min(1),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  instructionAz: text.optional(),
  explainAz: text,
  errorTags: z.array(errorTagSchema).optional(),
};

const options = (min: number, max: number) =>
  z.array(text).min(min).max(max).refine(unique, { message: 'Options must be unique' });

const wrongAz = z.record(z.string().regex(/^\d+$/), text).optional();

interface ChoiceShape {
  options: readonly unknown[];
  answer: number;
  wrongAz?: Record<string, string> | undefined;
}

function checkChoice(value: ChoiceShape, ctx: z.RefinementCtx): void {
  if (value.answer >= value.options.length) {
    ctx.addIssue({ code: 'custom', message: 'answer is out of range', path: ['answer'] });
  }
  for (const key of Object.keys(value.wrongAz ?? {})) {
    const index = Number(key);
    if (index >= value.options.length || index === value.answer) {
      ctx.addIssue({
        code: 'custom',
        message: `wrongAz key ${key} must be a wrong option index`,
        path: ['wrongAz', key],
      });
    }
  }
}

const answerIndex = z.number().int().nonnegative();

const mcqMeaning = z
  .strictObject({
    ...base,
    type: z.literal('mcq-meaning'),
    stem: z.strictObject({ en: text }),
    options: options(2, 6),
    answer: answerIndex,
    wrongAz,
  })
  .superRefine(checkChoice);

const mcqReverse = z
  .strictObject({
    ...base,
    type: z.literal('mcq-reverse'),
    stem: z.strictObject({ az: text }),
    options: options(2, 6),
    answer: answerIndex,
    wrongAz,
  })
  .superRefine(checkChoice);

const imagePick = z
  .strictObject({
    ...base,
    type: z.literal('image-pick'),
    stem: z.strictObject({ en: text }),
    options: z
      .array(z.strictObject({ image: idSchema('imageRef'), altAz: text }))
      .min(2)
      .max(6),
    answer: answerIndex,
  })
  .superRefine(checkChoice);

const listenPick = z
  .strictObject({
    ...base,
    type: z.literal('listen-pick'),
    audioText: text,
    options: options(2, 6),
    answer: answerIndex,
  })
  .superRefine(checkChoice);

const listenType = z.strictObject({
  ...base,
  type: z.literal('listen-type'),
  audioText: text,
  accepted: z.array(text).min(1),
});

const dictation = z.strictObject({
  ...base,
  type: z.literal('dictation'),
  text,
  accepted: z.array(text).optional(),
});

const translateType = z.strictObject({
  ...base,
  type: z.literal('translate-type'),
  az: text,
  accepted: z.array(text).min(1),
});

const clozeType = z.strictObject({
  ...base,
  type: z.literal('cloze-type'),
  before: z.string(),
  after: z.string(),
  accepted: z.array(text).min(1),
  hintAz: text.optional(),
  az: text.optional(),
});

const clozeChoice = z
  .strictObject({
    ...base,
    type: z.literal('cloze-choice'),
    before: z.string(),
    after: z.string(),
    options: options(2, 6),
    answer: answerIndex,
    wrongAz,
  })
  .superRefine(checkChoice);

const buildSentence = z
  .strictObject({
    ...base,
    type: z.literal('build-sentence'),
    az: text.optional(),
    tiles: z.array(text).min(2),
    distractors: z.array(text),
    accepted: z.array(z.array(text).min(1)).min(1),
  })
  .superRefine((value, ctx) => {
    value.accepted.forEach((sequence, index) => {
      const pool = [...value.tiles];
      for (const tile of sequence) {
        const at = pool.indexOf(tile);
        if (at === -1) {
          ctx.addIssue({
            code: 'custom',
            message: `accepted sequence uses "${tile}" which is not an available tile`,
            path: ['accepted', index],
          });
          return;
        }
        pool.splice(at, 1);
      }
    });
  });

const reorder = z
  .strictObject({
    ...base,
    type: z.literal('reorder'),
    chunks: z.array(text).min(2),
    accepted: z.array(z.array(z.number().int().nonnegative())).min(1),
  })
  .superRefine((value, ctx) => {
    value.accepted.forEach((sequence, index) => {
      const valid =
        sequence.length === value.chunks.length &&
        unique(sequence) &&
        sequence.every((position) => position < value.chunks.length);
      if (!valid) {
        ctx.addIssue({
          code: 'custom',
          message: 'accepted order must be a permutation of the chunk indexes',
          path: ['accepted', index],
        });
      }
    });
  });

const matchPairs = z.strictObject({
  ...base,
  type: z.literal('match-pairs'),
  pairs: z
    .array(z.tuple([text, text]))
    .min(3)
    .max(6),
});

const transform = z.strictObject({
  ...base,
  type: z.literal('transform'),
  source: text,
  taskAz: text,
  accepted: z.array(text).min(1),
});

const errorSpot = z
  .strictObject({
    ...base,
    type: z.literal('error-spot'),
    tokens: z.array(text).min(3),
    wrongIndex: z.number().int().nonnegative(),
  })
  .superRefine((value, ctx) => {
    if (value.wrongIndex >= value.tokens.length) {
      ctx.addIssue({ code: 'custom', message: 'wrongIndex is out of range', path: ['wrongIndex'] });
    }
  });

const errorCorrect = z
  .strictObject({
    ...base,
    type: z.literal('error-correct'),
    tokens: z.array(text).min(3),
    wrongIndex: z.number().int().nonnegative(),
    accepted: z.array(text).min(1),
  })
  .superRefine((value, ctx) => {
    if (value.wrongIndex >= value.tokens.length) {
      ctx.addIssue({ code: 'custom', message: 'wrongIndex is out of range', path: ['wrongIndex'] });
    }
  });

const categorize = z
  .strictObject({
    ...base,
    type: z.literal('categorize'),
    buckets: z
      .array(z.strictObject({ id: idSchema('generic'), label: text }))
      .min(2)
      .max(4),
    items: z.array(z.strictObject({ text, bucket: idSchema('generic') })).min(4),
  })
  .superRefine((value, ctx) => {
    const ids = new Set(value.buckets.map((bucket) => bucket.id));
    value.items.forEach((item, index) => {
      if (!ids.has(item.bucket)) {
        ctx.addIssue({
          code: 'custom',
          message: `item bucket "${item.bucket}" does not exist`,
          path: ['items', index, 'bucket'],
        });
      }
    });
  });

const trueFalse = z.strictObject({
  ...base,
  type: z.literal('true-false'),
  statement: text,
  answer: z.boolean(),
  refId: idSchema('generic'),
});

const dialogueChoice = z
  .strictObject({
    ...base,
    type: z.literal('dialogue-choice'),
    context: z.array(z.strictObject({ speaker: characterSchema, en: text })).min(1),
    options: options(2, 4),
    answer: answerIndex,
    wrongAz,
  })
  .superRefine(checkChoice);

const minimalPair = z.strictObject({
  ...base,
  type: z.literal('minimal-pair'),
  pair: z.tuple([text, text]),
  target: z.union([z.literal(0), z.literal(1)]),
});

const stressTap = z
  .strictObject({
    ...base,
    type: z.literal('stress-tap'),
    word: text,
    syllables: z.array(text).min(2),
    stressIndex: z.number().int().nonnegative(),
  })
  .superRefine((value, ctx) => {
    if (value.stressIndex >= value.syllables.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'stressIndex is out of range',
        path: ['stressIndex'],
      });
    }
    if (value.syllables.join('') !== value.word) {
      ctx.addIssue({
        code: 'custom',
        message: 'syllables must join back into the word',
        path: ['syllables'],
      });
    }
  });

const orderEvents = z.strictObject({
  ...base,
  type: z.literal('order-events'),
  events: z.array(text).min(3).max(6),
});

const explainWhy = z
  .strictObject({
    ...base,
    type: z.literal('explain-why'),
    sentence: text,
    focus: text,
    options: options(2, 4),
    answer: answerIndex,
  })
  .superRefine(checkChoice);

const spellScramble = z.strictObject({
  ...base,
  type: z.literal('spell-scramble'),
  word: z.string().regex(/^[a-zA-Z'-]{3,}$/, 'Expected a single English word'),
});

const speakAloud = z.strictObject({
  ...base,
  type: z.literal('speak-aloud'),
  en: text,
  az: text,
  chunkIds: z.array(chunkId).optional(),
  reveal: z.boolean().optional(),
});

const shadow = z.strictObject({
  ...base,
  type: z.literal('shadow'),
  lineIds: z.array(idSchema('dialogueLine')).min(1),
});

const timedTalk = z.strictObject({
  ...base,
  type: z.literal('timed-talk'),
  topicAz: text,
  topicEn: text,
  seconds: z.array(z.number().int().positive()).min(1).max(3),
  chunkIds: z.array(chunkId),
  checklistAz: z.array(text).min(1),
  model: text,
});

const freeWrite = z
  .strictObject({
    ...base,
    type: z.literal('free-write'),
    promptAz: text,
    promptEn: text,
    minWords: z.number().int().positive(),
    maxWords: z.number().int().positive(),
    requiredChunks: z.array(text),
    checklistAz: z.array(text).min(1),
    rubric: z
      .array(z.strictObject({ criterionAz: text, levelsAz: z.tuple([text, text, text]) }))
      .min(1),
    models: z.array(text).min(1),
  })
  .superRefine((value, ctx) => {
    if (value.maxWords < value.minWords) {
      ctx.addIssue({ code: 'custom', message: 'maxWords is below minWords', path: ['maxWords'] });
    }
  });

export const exerciseSchema = z.discriminatedUnion('type', [
  mcqMeaning,
  mcqReverse,
  imagePick,
  listenPick,
  listenType,
  dictation,
  translateType,
  clozeType,
  clozeChoice,
  buildSentence,
  reorder,
  matchPairs,
  transform,
  errorSpot,
  errorCorrect,
  categorize,
  trueFalse,
  dialogueChoice,
  minimalPair,
  stressTap,
  orderEvents,
  explainWhy,
  spellScramble,
  speakAloud,
  shadow,
  timedTalk,
  freeWrite,
]);

export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseOfType<T extends Exercise['type']> = Extract<Exercise, { type: T }>;
export { EXERCISE_TYPES };
