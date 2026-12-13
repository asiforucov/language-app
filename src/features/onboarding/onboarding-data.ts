import { z } from '@/lib/zod';
import { syncShell } from '@/app/shell-sync';
import type { NarDb } from '@/data/db';
import { cefrSchema, type PlacementItem, type Profile } from '@/data/schemas';
import { loadSettings, saveSetting } from '@/data/settings';
import { checkAnswer, type Response } from '@/engine/answer-check';
import {
  answerPlacement,
  nextPlacementItem,
  startPlacement,
  type PlacementAnswer,
  type PlacementState,
} from '@/engine/placement';
import { createRng } from '@/engine/rng';
import { CEFR_LEVELS, type CefrLevel, type Theme } from '@/engine/taxonomy';

export const GOALS = ['speaking', 'work', 'travel', 'study', 'fun'] as const;
export const INTERESTS = [
  'business',
  'music',
  'it',
  'film',
  'games',
  'travel',
  'food',
  'culture',
] as const satisfies readonly Theme[];
export const MINUTE_CHOICES = [30, 45, 60, 90] as const;
export const PLACEMENT_SESSION_ID = 'placement-session';

const draftSchema = z.object({
  name: z.string().max(40),
  accent: z.enum(['us', 'uk']),
  dailyMinutes: z.number().int().min(10).max(240),
  studyTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/),
  goals: z.array(z.string()),
  interests: z.array(z.enum(INTERESTS)),
});

export type Draft = z.infer<typeof draftSchema>;

export const DEFAULT_DRAFT: Draft = {
  name: '',
  accent: 'us',
  dailyMinutes: 60,
  studyTime: '',
  goals: ['speaking', 'work', 'travel'],
  interests: ['business', 'music', 'it', 'film', 'games'],
};

export function isInterest(value: string): value is (typeof INTERESTS)[number] {
  return (INTERESTS as readonly string[]).includes(value);
}

export async function loadDraft(db: NarDb, fallbackAccent: Draft['accent']): Promise<Draft> {
  const [settings, profile] = await Promise.all([loadSettings(db), db.profile.get('me')]);
  const stored = draftSchema.safeParse(settings.onboardingDraft);
  if (stored.success) return stored.data;
  const base: Draft = {
    ...DEFAULT_DRAFT,
    accent: fallbackAccent,
    dailyMinutes: settings.dailyMinutes,
    studyTime: settings.reminderTime ?? '',
  };
  if (!profile) return base;
  return {
    ...base,
    name: profile.name ?? '',
    goals: profile.goals,
    interests: profile.interests.filter(isInterest),
  };
}

export async function saveDraft(db: NarDb, draft: Draft): Promise<void> {
  await saveSetting(db, 'onboardingDraft', draft);
}

const answerSchema = z.object({
  itemId: z.string(),
  level: cefrSchema,
  section: z.enum(['vocab', 'pseudo', 'grammar', 'reading', 'listening']),
  correct: z.boolean(),
  claimedKnown: z.boolean().nullable(),
});

const sessionSchema = z.object({ seed: z.string(), answers: z.array(answerSchema) });

export type PlacementSession = z.infer<typeof sessionSchema>;

export async function loadPlacementSession(db: NarDb): Promise<PlacementSession | null> {
  const row = await db.lessonState.get(PLACEMENT_SESSION_ID);
  const first = row?.results[0];
  const parsed = sessionSchema.safeParse(
    first && typeof first === 'object' && 'session' in first ? first.session : null,
  );
  return parsed.success ? parsed.data : null;
}

export async function savePlacementSession(
  db: NarDb,
  session: PlacementSession,
  now: Date = new Date(),
): Promise<void> {
  const before = await db.lessonState.get(PLACEMENT_SESSION_ID);
  await db.lessonState.put({
    lessonId: PLACEMENT_SESSION_ID,
    stepIndex: session.answers.length,
    results: [{ stepIndex: 0, session }],
    startedAt: before?.startedAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
  });
}

export async function clearPlacementSession(db: NarDb): Promise<void> {
  await db.lessonState.delete(PLACEMENT_SESSION_ID);
}

export function placementStateOf(
  answers: readonly PlacementAnswer[],
  bank: readonly PlacementItem[],
): PlacementState | null {
  let state = startPlacement(bank);
  for (const answer of answers) {
    const item = bank.find((candidate) => candidate.id === answer.itemId);
    if (!item) return null;
    state = answerPlacement(state, item, answer.correct, answer.claimedKnown);
  }
  return state;
}

export function nextItemOf(
  state: PlacementState,
  bank: readonly PlacementItem[],
  seed: string,
): PlacementItem | null {
  return nextPlacementItem(state, bank, createRng(`${seed}:${state.answers.length}`));
}

export type PlacementResponse =
  { kind: 'known' } | { kind: 'unknown' } | { kind: 'answer'; response: Response };

export function gradePlacement(
  item: PlacementItem,
  given: PlacementResponse,
): Pick<PlacementAnswer, 'correct' | 'claimedKnown'> {
  const exercise = item.exercise;
  if (item.section === 'vocab' || item.section === 'pseudo') {
    const claimed = given.kind === 'known';
    return {
      correct: exercise.type === 'true-false' ? claimed === exercise.answer : false,
      claimedKnown: claimed,
    };
  }
  if (given.kind === 'answer') {
    return { correct: checkAnswer(exercise, given.response).correct, claimedKnown: null };
  }
  return { correct: false, claimedKnown: null };
}

export interface FinishInput {
  draft: Draft;
  level: CefrLevel;
  startUnitId: string;
  checkedLevel?: CefrLevel;
}

export async function finishOnboarding(
  db: NarDb,
  input: FinishInput,
  now: Date = new Date(),
): Promise<void> {
  const { draft, level, startUnitId, checkedLevel } = input;
  const before = await db.profile.get('me');
  const name = draft.name.trim();
  const levelCheck = checkedLevel
    ? { at: now.toISOString(), level: checkedLevel }
    : before?.levelCheck;
  const profile: Profile = {
    id: 'me',
    createdAt: before?.createdAt ?? now.toISOString(),
    ...(name === '' ? {} : { name }),
    startLevel: level,
    goals: draft.goals,
    interests: draft.interests,
    dailyMinutes: draft.dailyMinutes,
    startUnitId,
    ...(levelCheck ? { levelCheck } : {}),
    onboardingDone: true,
  };
  await db.profile.put(profile);
  await saveSetting(db, 'dailyMinutes', draft.dailyMinutes, now);
  await saveSetting(db, 'reminderTime', draft.studyTime === '' ? null : draft.studyTime, now);
  await db.settings.delete('onboardingDraft');
  await clearPlacementSession(db);
  await syncShell(db, now);
}

export function firstLessonOf(unitId: string): string {
  return `${unitId.replace(/^u-/, 'l-')}-1`;
}

export function newPlacementSession(): PlacementSession {
  return { seed: Math.random().toString(36).slice(2, 10), answers: [] };
}

export function levelOfUnit(
  units: readonly { id: string; level: string }[],
  unitId: string,
): CefrLevel {
  const level = units.find((unit) => unit.id === unitId)?.level;
  return CEFR_LEVELS.find((candidate) => candidate === level) ?? 'A0';
}
