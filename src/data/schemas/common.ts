import { z } from '@/lib/zod';
import {
  ACCENTS,
  CEFR_LEVELS,
  CHARACTER_IDS,
  POS,
  SKILLS,
  SOURCE_NAMES,
  STRANDS,
  THEMES,
} from '@/engine/taxonomy';
import { ERROR_TAGS } from '@/engine/error-tags';

export const cefrSchema = z.enum(CEFR_LEVELS);
export const accentSchema = z.enum(ACCENTS);
export const themeSchema = z.enum(THEMES);
export const skillSchema = z.enum(SKILLS);
export const strandSchema = z.enum(STRANDS);
export const characterSchema = z.enum(CHARACTER_IDS);
export const posSchema = z.enum(POS);
export const errorTagSchema = z.enum(ERROR_TAGS);

const KEBAB = '[a-z0-9]+(?:-[a-z0-9]+)*';
const LEVEL = '(?:a0|a1|a2|b1|b2|c1)';

export const ID_PATTERNS = {
  word: new RegExp(`^w-${KEBAB}$`),
  sense: new RegExp(`^w-${KEBAB}#[1-9]\\d*$`),
  chunk: new RegExp(`^ch-${KEBAB}$`),
  grammar: new RegExp(`^g-${LEVEL}-${KEBAB}$`),
  unit: new RegExp(`^u-${LEVEL}-\\d{2}$`),
  lesson: new RegExp(`^l-${LEVEL}-\\d{2}-[1-9]\\d*$`),
  exercise: new RegExp(`^(?:ex-${LEVEL}-\\d{2}|pl-${LEVEL}|cp-${LEVEL})-\\d{3}$`),
  story: new RegExp(`^st-${LEVEL}-\\d{2}$`),
  storyParagraph: new RegExp(`^st-${LEVEL}-\\d{2}-p[1-9]\\d*$`),
  dialogue: new RegExp(`^dl-${LEVEL}-\\d{2}-[1-9]\\d*$`),
  dialogueLine: new RegExp(`^dl-${LEVEL}-\\d{2}-[1-9]\\d*-l[1-9]\\d*$`),
  example: new RegExp(`^eg-${KEBAB}-[1-9]\\d*$`),
  note: new RegExp(`^n-${LEVEL}-\\d{2}-[1-9]\\d*$`),
  minimalPair: new RegExp(`^mp-${KEBAB}$`),
  resource: new RegExp(`^r-${KEBAB}$`),
  reading: new RegExp(`^rd-${LEVEL}-${KEBAB}$`),
  toolkit: new RegExp(`^tk-${KEBAB}$`),
  generic: new RegExp(`^${KEBAB}$`),
  imageRef: new RegExp(`^${KEBAB}$`),
} as const;

export type IdKind = keyof typeof ID_PATTERNS;

export function idSchema(kind: IdKind) {
  return z.string().regex(ID_PATTERNS[kind], `Invalid ${kind} id`);
}

export const wordId = idSchema('word');
export const senseId = idSchema('sense');
export const chunkId = idSchema('chunk');
export const grammarId = idSchema('grammar');
export const unitId = idSchema('unit');
export const lessonId = idSchema('lesson');
export const exerciseId = idSchema('exercise');
export const storyId = idSchema('story');
export const dialogueId = idSchema('dialogue');
export const exampleId = idSchema('example');
export const noteId = idSchema('note');
export const resourceId = idSchema('resource');

export const itemId = z.string().regex(new RegExp(`^${KEBAB}(?:#[1-9]\\d*)?$`), 'Invalid item id');

export const text = z.string().trim().min(1);

export const clipRefSchema = z.strictObject({ pack: text, id: text });

export const audioPairSchema = z.strictObject({
  us: clipRefSchema.optional(),
  uk: clipRefSchema.optional(),
});

export const sourceRefSchema = z.strictObject({
  source: z.enum(SOURCE_NAMES),
  ref: z.string().optional(),
});

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const isoTimestamp = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/,
    'Expected ISO timestamp',
  );

export function unique<T>(values: readonly T[]): boolean {
  return new Set(values).size === values.length;
}
