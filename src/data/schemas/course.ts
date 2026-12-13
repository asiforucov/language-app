import { z } from '@/lib/zod';
import {
  cefrSchema,
  characterSchema,
  chunkId,
  dialogueId,
  exerciseId,
  grammarId,
  idSchema,
  lessonId,
  noteId,
  resourceId,
  senseId,
  storyId,
  text,
  themeSchema,
  unique,
  unitId,
  wordId,
} from './common';
import { exerciseSchema } from './exercise';

export const levelSchema = z
  .strictObject({
    id: cefrSchema,
    titleAz: text,
    titleEn: text,
    stamp: z.strictObject({ cityAz: text, cityEn: text, svg: text }),
    hoursCumulative: z.number().nonnegative(),
    canDoAz: z.array(text).min(1),
    canDoEn: z.array(text).min(1),
    unitIds: z.array(unitId),
  })
  .superRefine((level, ctx) => {
    if (level.canDoAz.length !== level.canDoEn.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'canDoAz and canDoEn must have the same length',
        path: ['canDoEn'],
      });
    }
    if (!unique(level.unitIds)) {
      ctx.addIssue({ code: 'custom', message: 'unitIds must be unique', path: ['unitIds'] });
    }
    const prefix = `u-${level.id.toLowerCase()}-`;
    level.unitIds.forEach((id, index) => {
      if (!id.startsWith(prefix)) {
        ctx.addIssue({
          code: 'custom',
          message: `unit ${id} does not belong to level ${level.id}`,
          path: ['unitIds', index],
        });
      }
    });
  });

export const LESSON_KINDS = [
  'hook',
  'words',
  'grammar',
  'listen',
  'read',
  'use',
  'fluency',
  'boss',
] as const;

export const stepSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('intro-word'), itemId: senseId }),
  z.strictObject({ type: z.literal('intro-chunk'), itemId: chunkId }),
  z.strictObject({
    type: z.literal('intro-grammar'),
    grammarId,
    part: z.enum(['discovery', 'rule', 'contrast', 'errors', 'all']),
  }),
  z.strictObject({
    type: z.literal('story-page'),
    storyId,
    page: z.number().int().nonnegative(),
  }),
  z.strictObject({
    type: z.literal('dialogue'),
    dialogueId,
    mode: z.enum(['listen', 'read', 'roleplay', 'shadow']),
  }),
  z.strictObject({ type: z.literal('note'), noteId }),
  z.strictObject({ type: z.literal('exercise'), exerciseId }),
]);

export const lessonSchema = z.strictObject({
  id: lessonId,
  kind: z.enum(LESSON_KINDS),
  titleAz: text,
  estimatedMinutes: z.number().int().positive(),
  steps: z.array(stepSchema).min(1),
});

export const unitNoteSchema = z.strictObject({
  id: noteId,
  kind: z.enum(['culture', 'fun', 'usuk', 'break']),
  titleAz: text,
  textAz: text,
});

export const unitSchema = z
  .strictObject({
    id: unitId,
    level: cefrSchema,
    order: z.number().int().positive(),
    titleAz: text,
    titleEn: text,
    canDoAz: text,
    canDoEn: text,
    themes: z.array(themeSchema).min(1),
    estimatedMinutes: z.number().int().min(210).max(420),
    storyBeatAz: text,
    wordIds: z.array(wordId),
    chunkIds: z.array(chunkId),
    grammarIds: z.array(grammarId),
    storyId: storyId.optional(),
    dialogueIds: z.array(dialogueId),
    lessons: z.array(lessonSchema).length(9),
    exercises: z.array(exerciseSchema).min(1),
    bossExerciseIds: z.array(exerciseId).min(15).max(25),
    mediaIds: z.array(resourceId).min(1).max(3),
    toolkitRefs: z.array(idSchema('toolkit')).optional(),
    notes: z.array(unitNoteSchema).optional(),
    writingTaskIds: z.array(exerciseId).optional(),
    speakingTaskIds: z.array(exerciseId).optional(),
  })
  .superRefine((unit, ctx) => {
    const last = unit.lessons.at(-1);
    if (last?.kind !== 'boss') {
      ctx.addIssue({
        code: 'custom',
        message: 'The last lesson must be the boss',
        path: ['lessons'],
      });
    }
    if (unit.lessons.filter((lesson) => lesson.kind === 'boss').length !== 1) {
      ctx.addIssue({
        code: 'custom',
        message: 'Exactly one boss lesson is required',
        path: ['lessons'],
      });
    }
    if (!unique(unit.lessons.map((lesson) => lesson.id))) {
      ctx.addIssue({ code: 'custom', message: 'Lesson ids must be unique', path: ['lessons'] });
    }
    if (!unique(unit.exercises.map((exercise) => exercise.id))) {
      ctx.addIssue({ code: 'custom', message: 'Exercise ids must be unique', path: ['exercises'] });
    }
    if (!unique(unit.bossExerciseIds)) {
      ctx.addIssue({
        code: 'custom',
        message: 'bossExerciseIds must be unique',
        path: ['bossExerciseIds'],
      });
    }
  });

export const storyPageSchema = z.strictObject({
  scene: z.strictObject({
    setting: text,
    characters: z.array(characterSchema).min(1),
    mood: text.optional(),
    altAz: text,
  }),
  paragraphs: z
    .array(
      z.strictObject({
        id: idSchema('storyParagraph'),
        speaker: characterSchema.optional(),
        en: text,
        az: text,
      }),
    )
    .min(1),
  choice: z
    .strictObject({
      promptEn: text,
      promptAz: text,
      options: z
        .array(
          z.strictObject({
            en: text,
            az: text,
            nextPage: z.number().int().nonnegative(),
            noteAz: text,
          }),
        )
        .min(2)
        .max(3),
    })
    .optional(),
});

export const storySchema = z
  .strictObject({
    id: storyId,
    level: cefrSchema,
    unitId,
    episode: z.number().int().positive(),
    titleEn: text,
    titleAz: text,
    characters: z.array(characterSchema).min(1),
    pages: z.array(storyPageSchema).min(1),
    questionIds: z.array(exerciseId),
    newWordIds: z.array(wordId),
    targetForms: z.array(text).optional(),
    coverage: z.number().min(0).max(1).optional(),
  })
  .superRefine((story, ctx) => {
    story.pages.forEach((page, pageIndex) => {
      page.choice?.options.forEach((option, optionIndex) => {
        if (option.nextPage >= story.pages.length) {
          ctx.addIssue({
            code: 'custom',
            message: 'nextPage points past the last page',
            path: ['pages', pageIndex, 'choice', 'options', optionIndex, 'nextPage'],
          });
        }
      });
    });
  });

export const dialogueSchema = z.strictObject({
  id: dialogueId,
  level: cefrSchema,
  unitId,
  scenarioAz: text,
  scenarioEn: text,
  setting: text,
  lines: z
    .array(
      z.strictObject({
        id: idSchema('dialogueLine'),
        speaker: characterSchema,
        en: text,
        az: text,
        chunkIds: z.array(chunkId).optional(),
      }),
    )
    .min(2),
  roleplay: z.strictObject({ learnerSpeaker: characterSchema }).optional(),
});

export const readingSchema = z.strictObject({
  id: idSchema('reading'),
  level: cefrSchema,
  themes: z.array(themeSchema),
  titleEn: text,
  titleAz: text,
  paragraphs: z.array(z.strictObject({ id: text, en: text, az: text })).min(1),
  questionIds: z.array(exerciseId),
  minutes: z.number().positive(),
  coverageTarget: z.literal(0.98),
});

export type Level = z.infer<typeof levelSchema>;
export type UnitNote = z.infer<typeof unitNoteSchema>;
export type Step = z.infer<typeof stepSchema>;
export type Lesson = z.infer<typeof lessonSchema>;
export type UnitBundle = z.infer<typeof unitSchema>;
export type Story = z.infer<typeof storySchema>;
export type StoryPage = z.infer<typeof storyPageSchema>;
export type Dialogue = z.infer<typeof dialogueSchema>;
export type Reading = z.infer<typeof readingSchema>;
