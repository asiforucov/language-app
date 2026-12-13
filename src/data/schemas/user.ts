import { z } from '@/lib/zod';
import { EXERCISE_TYPES } from '@/engine/taxonomy';
import {
  cefrSchema,
  errorTagSchema,
  idSchema,
  isoDate,
  isoTimestamp,
  itemId,
  text,
  themeSchema,
  unitId,
} from './common';

export const fsrsStateSchema = z.looseObject({
  due: isoTimestamp,
  stability: z.number(),
  difficulty: z.number(),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  state: z.number().int().min(0).max(3),
  last_review: isoTimestamp.optional(),
  elapsed_days: z.number().optional(),
  scheduled_days: z.number().optional(),
  learning_steps: z.number().optional(),
});

export const CARD_KINDS = [
  'recognition',
  'recall',
  'listening',
  'spelling',
  'cloze',
  'build',
  'transform',
  'perception',
  'production-speak',
] as const;

export const ITEM_KINDS = ['word', 'chunk', 'grammar', 'sentence', 'sound', 'custom'] as const;

const flag = z.union([z.literal(0), z.literal(1)]);

export const cardSchema = z.strictObject({
  id: text,
  itemId,
  itemKind: z.enum(ITEM_KINDS),
  cardKind: z.enum(CARD_KINDS),
  level: cefrSchema,
  due: isoTimestamp,
  state: z.number().int().min(0).max(3),
  suspended: flag,
  leech: z.boolean(),
  createdAt: isoTimestamp,
  fsrs: fsrsStateSchema,
});

export const reviewLogSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  cardId: text,
  ts: isoTimestamp,
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  exerciseType: z.enum(EXERCISE_TYPES),
  ms: z.number().int().nonnegative(),
  hintsUsed: z.number().int().nonnegative(),
  fsrsLog: z.unknown(),
});

export const attemptSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  exerciseId: text,
  unitId: unitId.optional(),
  type: z.enum(EXERCISE_TYPES).optional(),
  ts: isoTimestamp,
  correct: z.boolean(),
  partial: z.number().min(0).max(1).optional(),
  given: z.string(),
  errorTags: z.array(errorTagSchema),
  ms: z.number().int().nonnegative(),
  hintsUsed: z.number().int().nonnegative(),
  translationPeeks: z.number().int().nonnegative(),
});

export const profileSchema = z.strictObject({
  id: z.literal('me'),
  createdAt: isoTimestamp,
  name: text.optional(),
  startLevel: cefrSchema,
  goals: z.array(z.string()),
  interests: z.array(themeSchema),
  dailyMinutes: z.number().int().min(10).max(240),
  startUnitId: unitId.optional(),
  levelCheck: z.strictObject({ at: isoTimestamp, level: cefrSchema }).optional(),
  onboardingDone: z.boolean(),
});

export const settingSchema = z.strictObject({
  key: text,
  value: z.unknown(),
  updatedAt: isoTimestamp,
});

export const unitProgressSchema = z.strictObject({
  unitId,
  lessonsDone: z.array(idSchema('generic')),
  bossScore: z.number().min(0).max(1).optional(),
  unlocked: z.boolean(),
  skipped: z.boolean().optional(),
  startedAt: isoTimestamp.optional(),
  completedAt: isoTimestamp.optional(),
});

export const lessonStateSchema = z.strictObject({
  lessonId: text,
  unitId: unitId.optional(),
  stepIndex: z.number().int().nonnegative(),
  results: z.array(z.looseObject({ stepIndex: z.number().int().nonnegative() })),
  startedAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

export const missionSchema = z.strictObject({
  date: isoDate,
  seed: z.number().int().optional(),
  dayType: z.enum(['normal', 'short', 'weekly', 'evening', 'catch-up']).optional(),
  estimatedMinutes: z.number().nonnegative().optional(),
  reasons: z.array(z.looseObject({ code: text })).optional(),
  blocks: z.array(z.looseObject({ kind: text, status: text })),
});

export const xpLedgerSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  date: isoDate,
  ts: isoTimestamp,
  source: text,
  amount: z.number().int(),
});

export const activitySchema = z.strictObject({
  date: isoDate,
  minutes: z.number().nonnegative(),
  input: z.number().nonnegative(),
  output: z.number().nonnegative(),
  language: z.number().nonnegative(),
  fluency: z.number().nonnegative(),
});

export const streakSchema = z.strictObject({
  id: z.literal('me'),
  current: z.number().int().nonnegative(),
  longest: z.number().int().nonnegative(),
  lastActiveDate: isoDate.optional(),
  freezes: z.number().int().nonnegative(),
  restDays: z.array(isoDate),
  frozenDays: z.array(isoDate).optional(),
  lastActiveAt: isoTimestamp.optional(),
  settledThrough: isoDate.optional(),
  broken: z
    .strictObject({
      value: z.number().int().nonnegative(),
      on: isoDate,
      missions: z.number().int().nonnegative(),
    })
    .optional(),
  lastRepairMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});

export const questProgressSchema = z.strictObject({
  id: text,
  periodKey: text,
  progress: z.number().nonnegative(),
  target: z.number().positive(),
  done: z.boolean(),
  claimedAt: isoTimestamp.optional(),
});

export const achievementEarnedSchema = z.strictObject({ id: text, earnedAt: isoTimestamp });

export const immersionLogSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  date: isoDate,
  minutes: z.number().positive(),
  resourceId: text.optional(),
  kind: text,
  note: text.optional(),
});

export const noteSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  targetId: text,
  text,
  updatedAt: isoTimestamp,
});

export const journalSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  date: isoDate,
  text,
  lang: z.enum(['az', 'en']),
});

export const reflectionSchema = z.strictObject({
  week: z.string().regex(/^\d{4}-W\d{2}$/, 'Expected YYYY-Www'),
  date: isoDate,
  confidence: z.number().int().min(1).max(5),
  focus: z.string().max(300),
  updatedAt: isoTimestamp,
});

export const errorNotebookSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  tag: errorTagSchema,
  ts: isoTimestamp,
  exerciseId: text,
  given: z.string(),
  expected: z.string().optional(),
  resolved: flag,
});

export const customItemSchema = z.strictObject({
  id: text,
  front: text,
  back: text,
  example: text.optional(),
  createdAt: isoTimestamp,
});

export const listSchema = z.strictObject({ id: text, name: text, createdAt: isoTimestamp });

export const listItemSchema = z.strictObject({
  listId: text,
  itemId: text,
  addedAt: isoTimestamp,
});

export const writingDraftSchema = z.strictObject({
  taskId: text,
  text: z.string(),
  updatedAt: isoTimestamp,
});

export const snapshotSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  ts: isoTimestamp,
  schemaVersion: z.number().int().positive(),
  data: z.string(),
});

export const audioCacheSchema = z.strictObject({
  packId: text,
  size: z.number().int().nonnegative(),
  version: text,
  cachedAt: isoTimestamp,
});

export const diagnosticSchema = z.strictObject({
  id: z.number().int().positive().optional(),
  ts: isoTimestamp,
  level: z.enum(['info', 'warn', 'error']),
  message: text,
});

export const clipFlagSchema = z.strictObject({
  clipId: text,
  ts: isoTimestamp,
  note: text.optional(),
});

export const backupSchema = z.strictObject({
  app: z.literal('narenglish'),
  schemaVersion: z.number().int().positive(),
  exportedAt: isoTimestamp,
  tables: z.record(z.string(), z.array(z.unknown())),
});

export type FsrsState = z.infer<typeof fsrsStateSchema>;
export type Card = z.infer<typeof cardSchema>;
export type ReviewLogRow = z.infer<typeof reviewLogSchema>;
export type Attempt = z.infer<typeof attemptSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Setting = z.infer<typeof settingSchema>;
export type UnitProgress = z.infer<typeof unitProgressSchema>;
export type LessonState = z.infer<typeof lessonStateSchema>;
export type Mission = z.infer<typeof missionSchema>;
export type XpLedgerRow = z.infer<typeof xpLedgerSchema>;
export type Streak = z.infer<typeof streakSchema>;
export type ActivityRow = z.infer<typeof activitySchema>;
export type QuestProgress = z.infer<typeof questProgressSchema>;
export type AchievementEarned = z.infer<typeof achievementEarnedSchema>;
export type ImmersionLogRow = z.infer<typeof immersionLogSchema>;
export type NoteRow = z.infer<typeof noteSchema>;
export type JournalRow = z.infer<typeof journalSchema>;
export type Reflection = z.infer<typeof reflectionSchema>;
export type ErrorNotebookRow = z.infer<typeof errorNotebookSchema>;
export type CustomItem = z.infer<typeof customItemSchema>;
export type ListRow = z.infer<typeof listSchema>;
export type ListItemRow = z.infer<typeof listItemSchema>;
export type WritingDraft = z.infer<typeof writingDraftSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type AudioCacheRow = z.infer<typeof audioCacheSchema>;
export type Diagnostic = z.infer<typeof diagnosticSchema>;
export type ClipFlag = z.infer<typeof clipFlagSchema>;
export type Backup = z.infer<typeof backupSchema>;
