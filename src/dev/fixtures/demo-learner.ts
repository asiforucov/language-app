import { syncShell } from '@/app/shell-sync';
import { content } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Card, ErrorNotebookRow } from '@/data/schemas';
import { localDateKey } from '@/engine/dates';
import type { ErrorTag } from '@/engine/error-tags';
import { createItemCards } from '@/engine/srs';
import type { CefrLevel } from '@/engine/taxonomy';
import { localTimeZone } from '@/lib/time-zone';

const DAY_MS = 86_400_000;

export async function seedOnboarded(
  db: NarDb,
  now: Date,
  level: CefrLevel = 'A0',
  startUnitId = 'u-a0-01',
): Promise<void> {
  if (await db.profile.get('me')) return;
  await db.profile.put({
    id: 'me',
    createdAt: now.toISOString(),
    startLevel: level,
    startUnitId,
    goals: ['speaking', 'work', 'travel'],
    interests: ['business', 'music', 'it', 'film', 'games'],
    dailyMinutes: 60,
    onboardingDone: true,
  });
}

export async function seedDueCards(db: NarDb, count: number, now: Date): Promise<number> {
  const words = await content.words('A1');
  const created = new Date(now.getTime() - 20 * DAY_MS);
  const due = new Date(now.getTime() - DAY_MS).toISOString();
  const cards: Card[] = words
    .flatMap((word) => createItemCards(`${word.id}#1`, 'word', 'A1', created))
    .slice(0, count)
    .map((card) => ({
      ...card,
      due,
      state: 2,
      fsrs: {
        ...card.fsrs,
        due,
        state: 2,
        stability: 5,
        difficulty: 5,
        reps: 3,
        lapses: 0,
        last_review: created.toISOString(),
      },
    }));
  await db.cards.bulkPut(cards);
  await syncShell(db, now);
  return cards.length;
}

const MISTAKES: readonly {
  tag: ErrorTag;
  days: readonly number[];
  given: string;
  expected: string;
}[] = [
  {
    tag: 'agreement',
    days: [0, 0, 1, 2, 3, 8, 9, 11],
    given: 'She are a nurse',
    expected: 'She is a nurse',
  },
  {
    tag: 'pronoun-gender',
    days: [0, 3, 10],
    given: 'He is my sister',
    expected: 'She is my sister',
  },
  { tag: 'be-missing', days: [1, 12], given: 'I a student', expected: 'I am a student' },
];

export async function applyMistakesLearner(db: NarDb, now: Date = new Date()): Promise<void> {
  await applyDemoLearner(db, now);
  const unit = await content.unit('u-a1-01');
  if (!unit) return;
  await db.unitProgress.put({
    unitId: unit.id,
    lessonsDone: unit.lessons.map((lesson) => lesson.id),
    unlocked: true,
    startedAt: new Date(now.getTime() - 14 * DAY_MS).toISOString(),
    completedAt: new Date(now.getTime() - 13 * DAY_MS).toISOString(),
  });
  const rows: ErrorNotebookRow[] = MISTAKES.flatMap((mistake) => {
    const tagged = unit.exercises.filter((exercise) => exercise.errorTags?.includes(mistake.tag));
    return mistake.days.map((days, index) => ({
      tag: mistake.tag,
      ts: new Date(now.getTime() - days * DAY_MS - index * 60_000).toISOString(),
      exerciseId:
        tagged[index % Math.max(1, tagged.length)]?.id ?? unit.exercises[0]?.id ?? 'ex-a1-01-001',
      given: mistake.given,
      expected: mistake.expected,
      resolved: 0 as const,
    }));
  });
  await db.errorNotebook.bulkAdd(rows);
}

export async function applyDemoLearner(db: NarDb, now: Date = new Date()): Promise<void> {
  await seedOnboarded(db, now, 'A1', 'u-a1-01');
  await seedDueCards(db, 62, now);
  const today = localDateKey(now, localTimeZone());
  await db.activity.put({
    date: today,
    minutes: 18,
    input: 4,
    output: 2,
    language: 10,
    fluency: 2,
  });
  await db.streak.put({
    id: 'me',
    current: 34,
    longest: 34,
    freezes: 2,
    restDays: [],
    lastActiveDate: today,
    lastActiveAt: now.toISOString(),
    settledThrough: today,
  });
  await syncShell(db, now);
}

export async function applyProgressLearner(db: NarDb, now: Date = new Date()): Promise<void> {
  await seedOnboarded(db, now, 'A0', 'u-a0-01');
  const summaries = (await content.unitSummaries())
    .map((summary) => summary.id)
    .filter((id) => id <= 'u-a1-12')
    .sort();
  const doneIds = summaries.filter((id) => id < 'u-a1-12');
  const created = new Date(now.getTime() - 30 * DAY_MS);
  const words = (await Promise.all((['A0', 'A1'] as const).map((level) => content.words(level))))
    .flat()
    .filter((word) => word.introducedIn !== undefined && doneIds.includes(word.introducedIn));
  const cards: Card[] = words
    .flatMap((word) => createItemCards(`${word.id}#1`, 'word', word.cefr, created))
    .map((card, index) => {
      const due = new Date(
        now.getTime() + (index < 62 ? -DAY_MS : ((index % 20) + 1) * DAY_MS),
      ).toISOString();
      return {
        ...card,
        due,
        state: 2,
        fsrs: {
          ...card.fsrs,
          due,
          state: 2,
          stability: 8,
          difficulty: 5,
          reps: 4,
          lapses: 0,
          last_review: created.toISOString(),
        },
      };
    });
  await db.cards.bulkPut(cards);
  for (const [index, id] of summaries.entries()) {
    const unit = await content.unit(id);
    if (!unit) continue;
    const finished = id < 'u-a1-12';
    await db.unitProgress.put({
      unitId: unit.id,
      lessonsDone: finished ? unit.lessons.map((lesson) => lesson.id) : [unit.lessons[0]?.id ?? ''],
      unlocked: true,
      startedAt: new Date(now.getTime() - (summaries.length - index) * DAY_MS).toISOString(),
      ...(finished
        ? {
            completedAt: new Date(
              now.getTime() - (summaries.length - index - 1) * DAY_MS,
            ).toISOString(),
          }
        : {}),
    });
  }
  const today = localDateKey(now, localTimeZone());
  await db.activity.put({
    date: today,
    minutes: 32,
    input: 6,
    output: 3,
    language: 18,
    fluency: 5,
  });
  await db.streak.put({
    id: 'me',
    current: 21,
    longest: 21,
    freezes: 2,
    restDays: [],
    lastActiveDate: today,
    lastActiveAt: now.toISOString(),
    settledThrough: today,
  });
  await syncShell(db, now);
}
