import { z } from '@/lib/zod';
import {
  audioPairSchema,
  cefrSchema,
  chunkId,
  errorTagSchema,
  exampleId,
  exerciseId,
  grammarId,
  idSchema,
  posSchema,
  sourceRefSchema,
  text,
  themeSchema,
  unitId,
  wordId,
} from './common';

export const exampleSchema = z.strictObject({
  id: exampleId,
  en: text,
  az: text,
  highlight: text.optional(),
  cefr: cefrSchema.optional(),
  audio: audioPairSchema.optional(),
  source: sourceRefSchema.optional(),
});

export const senseSchema = z.strictObject({
  n: z.number().int().positive(),
  meaningAz: z.array(text).min(1),
  definitionEn: text.optional(),
  register: z.enum(['neutral', 'formal', 'informal', 'slang']).optional(),
  usukNote: text.optional(),
  examples: z.array(exampleSchema).min(1),
});

export const mnemonicSchema = z.strictObject({
  keywordAz: text,
  sceneAz: text,
  highlight: text,
  score: z.number().min(0).max(10),
});

export const imageSchema = z.strictObject({
  kind: z.enum(['emoji', 'svg']),
  value: idSchema('imageRef'),
  altAz: text,
});

export const wordFormsSchema = z.strictObject({
  plural: text.optional(),
  past: text.optional(),
  pp: text.optional(),
  third: text.optional(),
  ing: text.optional(),
  comp: text.optional(),
  sup: text.optional(),
});

export const wordSchema = z
  .strictObject({
    id: wordId,
    kind: z.literal('word'),
    lemma: text,
    pos: posSchema,
    cefr: cefrSchema,
    ipa: z.strictObject({ us: text, uk: text }),
    respellAz: z.strictObject({ us: text, uk: text.optional() }).optional(),
    forms: wordFormsSchema.optional(),
    senses: z.array(senseSchema).min(1),
    family: z.array(text).optional(),
    synonyms: z.array(text).optional(),
    antonyms: z.array(text).optional(),
    collocations: z.array(text).optional(),
    image: imageSchema.optional(),
    mnemonic: mnemonicSchema.optional(),
    falseFriend: z.strictObject({ trapAz: text, noteAz: text }).optional(),
    cognate: z.enum(['true', 'partial', 'false']).optional(),
    noteAz: text.max(160).optional(),
    themes: z.array(themeSchema),
    lists: z.array(z.string()).optional(),
    freqRank: z.number().int().positive().optional(),
    confusableWith: z.array(wordId).optional(),
    introducedIn: unitId.optional(),
    audio: audioPairSchema.optional(),
    sources: z.array(sourceRefSchema).min(1),
  })
  .superRefine((word, ctx) => {
    word.senses.forEach((sense, index) => {
      if (sense.n !== index + 1) {
        ctx.addIssue({
          code: 'custom',
          message: `Sense numbers must run 1..n in order, got ${sense.n} at position ${index + 1}`,
          path: ['senses', index, 'n'],
        });
      }
    });
  });

export const chunkSchema = z.strictObject({
  id: chunkId,
  kind: z.literal('chunk'),
  text,
  meaningAz: text,
  function: text,
  register: z.enum(['neutral', 'formal', 'informal']),
  cefr: cefrSchema,
  slots: z.array(z.strictObject({ name: text, examples: z.array(text).min(1) })).optional(),
  examples: z.array(exampleSchema).min(1),
  themes: z.array(themeSchema),
  introducedIn: unitId.optional(),
  audio: audioPairSchema.optional(),
  ipaHint: text.optional(),
});

export const richBlockSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('p'), textAz: text }),
  z.strictObject({ kind: z.literal('list'), itemsAz: z.array(text).min(1) }),
  z.strictObject({
    kind: z.literal('example'),
    en: text,
    az: text,
    highlight: text.optional(),
  }),
  z.strictObject({ kind: z.literal('tip'), textAz: text }),
  z.strictObject({ kind: z.literal('warning'), textAz: text }),
]);

export const DIAGRAM_KINDS = [
  'tense-timeline',
  'in-on-at',
  'article-tree',
  'svo-rails',
  'conditional-ladder',
  'verb-pattern',
  'custom',
] as const;

export const grammarSchema = z.strictObject({
  id: grammarId,
  kind: z.literal('grammar'),
  cefr: cefrSchema,
  titleAz: text,
  titleEn: text,
  summaryAz: text,
  discovery: z.strictObject({
    examples: z.array(z.strictObject({ en: text, az: text, highlight: z.array(text) })).min(2),
    questionAz: text,
    answerAz: text,
  }),
  rule: z.array(richBlockSchema).min(1),
  forms: z
    .strictObject({
      caption: text,
      columns: z.array(z.string()).min(2),
      rows: z.array(z.array(z.string())).min(1),
    })
    .optional(),
  diagram: z
    .strictObject({
      kind: z.enum(DIAGRAM_KINDS),
      params: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
  azContrast: z.array(z.strictObject({ az: text, en: text, noteAz: text })),
  commonErrors: z.array(
    z.strictObject({ wrong: text, right: text, whyAz: text, tag: errorTagSchema }),
  ),
  related: z.array(grammarId).optional(),
  testYourselfIds: z.array(exerciseId),
  taughtIn: z.array(unitId),
});

export const minimalPairSetSchema = z.strictObject({
  id: idSchema('minimalPair'),
  contrast: text,
  tag: errorTagSchema,
  cefr: cefrSchema,
  tipAz: text,
  pairs: z.array(z.strictObject({ a: text, b: text, ipaA: text, ipaB: text })).min(10),
});

export type Example = z.infer<typeof exampleSchema>;
export type Sense = z.infer<typeof senseSchema>;
export type Word = z.infer<typeof wordSchema>;
export type Chunk = z.infer<typeof chunkSchema>;
export type RichBlock = z.infer<typeof richBlockSchema>;
export type GrammarPoint = z.infer<typeof grammarSchema>;
export type MinimalPairSet = z.infer<typeof minimalPairSetSchema>;
export type Mnemonic = z.infer<typeof mnemonicSchema>;
