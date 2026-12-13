import { z } from '@/lib/zod';
import {
  cefrSchema,
  exerciseId,
  idSchema,
  isoDate,
  resourceId,
  text,
  themeSchema,
  unitId,
} from './common';
import { exerciseSchema } from './exercise';

export const RESOURCE_TYPES = [
  'youtube-channel',
  'youtube-search',
  'film',
  'series',
  'podcast',
  'game',
  'song',
  'website',
  'tool',
  'book',
] as const;

const httpsUrl = z.url({ protocol: /^https$/ });

export const resourceSchema = z
  .strictObject({
    id: resourceId,
    type: z.enum(RESOURCE_TYPES),
    title: text,
    creator: text.optional(),
    year: z.number().int().min(1900).max(2100).optional(),
    url: httpsUrl.optional(),
    searchUrl: httpsUrl.optional(),
    levels: z.array(cefrSchema).min(1),
    themes: z.array(themeSchema),
    accent: z.enum(['us', 'uk', 'mixed', 'other']),
    descriptionAz: text,
    howToUseAz: z.partialRecord(cefrSchema, text),
    minutes: z.number().positive().optional(),
    ageNote: text.optional(),
    verifiedAt: isoDate.optional(),
  })
  .superRefine((resource, ctx) => {
    if (!resource.url && !resource.searchUrl) {
      ctx.addIssue({
        code: 'custom',
        message: 'A resource needs a verified url or a searchUrl',
        path: ['searchUrl'],
      });
    }
  });

const ruleSchema = z.looseObject({ kind: text });

export const achievementSchema = z.strictObject({
  id: idSchema('generic'),
  group: text,
  titleAz: text,
  descriptionAz: text,
  icon: idSchema('generic'),
  secret: z.boolean().optional(),
  rule: ruleSchema,
});

export const questSchema = z.strictObject({
  id: idSchema('generic'),
  cadence: z.enum(['daily', 'weekly']),
  titleAz: text,
  rule: ruleSchema,
  xp: z.number().int().nonnegative(),
  freeze: z.boolean().optional(),
  achievable: z.boolean().optional(),
});

export const placementItemSchema = z.strictObject({
  id: idSchema('generic'),
  level: cefrSchema,
  section: z.enum(['vocab', 'pseudo', 'grammar', 'reading', 'listening']),
  exercise: exerciseSchema,
  discrimination: z.number().optional(),
});

export const checkpointSchema = z.strictObject({
  level: cefrSchema,
  sections: z
    .array(
      z.strictObject({
        id: idSchema('generic'),
        titleAz: text,
        exerciseIds: z.array(exerciseId).min(1),
        minutes: z.number().positive(),
      }),
    )
    .min(1),
  writingTask: exerciseId,
  speakingTasks: z.array(exerciseId),
  passRule: z.strictObject({
    overall: z.number().min(0).max(1),
    perSection: z.number().min(0).max(1),
  }),
});

export const TOOLKIT_THEMES = ['business', 'travel', 'it', 'music'] as const;

export const toolkitPhraseSchema = z.strictObject({
  id: idSchema('toolkit'),
  en: text,
  az: text,
  level: cefrSchema,
  register: z.enum(['neutral', 'formal', 'informal']).optional(),
  noteAz: text.optional(),
});

export const toolkitSectionSchema = z.strictObject({
  id: idSchema('toolkit'),
  titleAz: text,
  titleEn: text,
  descriptionAz: text,
  phrases: z.array(toolkitPhraseSchema).min(6),
  unitIds: z.array(unitId).optional(),
});

export const toolkitSchema = z.strictObject({
  id: idSchema('toolkit'),
  theme: z.enum(TOOLKIT_THEMES),
  titleAz: text,
  titleEn: text,
  descriptionAz: text,
  sections: z.array(toolkitSectionSchema).min(6),
});

export const irregularVerbSchema = z.strictObject({
  id: idSchema('generic'),
  base: text,
  past: text,
  participle: text,
  altPast: text.optional(),
  altParticiple: text.optional(),
  meaningAz: text,
  pattern: idSchema('generic'),
  level: cefrSchema,
  example: z.strictObject({ en: text, az: text }),
});

export const PHRASAL_TOPICS = [
  'daily',
  'business',
  'it',
  'travel',
  'people',
  'home',
  'study',
  'money',
  'health',
  'food',
] as const;

export const phrasalVerbSchema = z.strictObject({
  id: idSchema('generic'),
  verb: text,
  particle: text,
  text,
  separable: z.boolean(),
  meaningAz: text,
  topic: z.enum(PHRASAL_TOPICS),
  level: cefrSchema,
  example: z.strictObject({ en: text, az: text }),
});

export const FACT_KINDS = ['english', 'usuk', 'music', 'tech', 'culture'] as const;

export const factSchema = z.strictObject({
  id: idSchema('generic'),
  kind: z.enum(FACT_KINDS),
  titleAz: text,
  textAz: text,
  en: text.optional(),
  level: cefrSchema,
});

export const glossaryEntrySchema = z.strictObject({
  id: idSchema('generic'),
  en: text,
  az: text,
});

export type Resource = z.infer<typeof resourceSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type Quest = z.infer<typeof questSchema>;
export type PlacementItem = z.infer<typeof placementItemSchema>;
export type Checkpoint = z.infer<typeof checkpointSchema>;
export type GlossaryEntry = z.infer<typeof glossaryEntrySchema>;
export type ToolkitPhrase = z.infer<typeof toolkitPhraseSchema>;
export type ToolkitSection = z.infer<typeof toolkitSectionSchema>;
export type Toolkit = z.infer<typeof toolkitSchema>;
export type IrregularVerb = z.infer<typeof irregularVerbSchema>;
export type PhrasalVerb = z.infer<typeof phrasalVerbSchema>;
export type Fact = z.infer<typeof factSchema>;
