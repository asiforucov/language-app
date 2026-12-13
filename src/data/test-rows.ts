import type { NarDb } from './db';
import type { Row } from './tables';

const TS = '2026-11-30T10:00:00.000Z';
const LATER = '2026-12-01T10:00:00.000Z';

export const sampleRows: Record<string, Row[]> = {
  cards: [
    {
      id: 'w-door#1::recognition',
      itemId: 'w-door#1',
      itemKind: 'word',
      cardKind: 'recognition',
      level: 'A0',
      due: '2026-12-02T08:00:00.000Z',
      state: 2,
      suspended: 0,
      leech: false,
      createdAt: TS,
      fsrs: {
        due: '2026-12-02T08:00:00.000Z',
        stability: 4.2,
        difficulty: 5.1,
        reps: 3,
        lapses: 0,
        state: 2,
        last_review: TS,
      },
    },
    {
      id: 'w-cat#1::recall',
      itemId: 'w-cat#1',
      itemKind: 'word',
      cardKind: 'recall',
      level: 'A0',
      due: '2026-11-29T08:00:00.000Z',
      state: 1,
      suspended: 0,
      leech: false,
      createdAt: TS,
      fsrs: {
        due: '2026-11-29T08:00:00.000Z',
        stability: 1.1,
        difficulty: 6.3,
        reps: 1,
        lapses: 1,
        state: 1,
      },
    },
  ],
  reviewLogs: [
    {
      cardId: 'w-door#1::recognition',
      ts: TS,
      rating: 3,
      exerciseType: 'mcq-meaning',
      ms: 2100,
      hintsUsed: 0,
      fsrsLog: { rating: 3 },
    },
  ],
  attempts: [
    {
      exerciseId: 'ex-a1-01-001',
      unitId: 'u-a1-01',
      ts: TS,
      correct: true,
      given: 'iş yoldaşı',
      errorTags: [],
      ms: 3000,
      hintsUsed: 0,
      translationPeeks: 0,
    },
    {
      exerciseId: 'ex-a1-01-007',
      unitId: 'u-a1-01',
      ts: LATER,
      correct: false,
      given: 'is',
      errorTags: ['agreement'],
      ms: 4000,
      hintsUsed: 1,
      translationPeeks: 0,
    },
  ],
  unitProgress: [
    {
      unitId: 'u-a1-01',
      lessonsDone: ['l-a1-01-1', 'l-a1-01-2'],
      unlocked: true,
      bossScore: 0.8,
      startedAt: TS,
    },
  ],
  lessonState: [
    {
      lessonId: 'l-a1-01-3',
      unitId: 'u-a1-01',
      stepIndex: 4,
      results: [{ stepIndex: 0, correct: true }],
      startedAt: TS,
      updatedAt: LATER,
    },
  ],
  missions: [{ date: '2026-11-30', seed: 7, blocks: [{ kind: 'review', status: 'done' }] }],
  settings: [
    { key: 'dailyMinutes', value: 45, updatedAt: TS },
    { key: 'desiredRetention', value: 0.92, updatedAt: LATER },
  ],
  profile: [
    {
      id: 'me',
      createdAt: TS,
      name: 'Kamran',
      startLevel: 'A0',
      goals: ['speaking', 'work'],
      interests: ['business', 'music'],
      dailyMinutes: 60,
      onboardingDone: true,
    },
  ],
  xpLedger: [{ date: '2026-11-30', ts: TS, source: 'lesson', amount: 40 }],
  activity: [{ date: '2026-11-30', minutes: 42, input: 10, output: 6, language: 20, fluency: 6 }],
  streak: [
    {
      id: 'me',
      current: 5,
      longest: 9,
      lastActiveDate: '2026-11-30',
      freezes: 1,
      restDays: ['2026-11-26'],
    },
  ],
  quests: [
    { id: 'daily-review-20', periodKey: '2026-11-30', progress: 12, target: 20, done: false },
  ],
  achievements: [{ id: 'first-lesson', earnedAt: TS }],
  immersionLog: [
    {
      date: '2026-11-30',
      minutes: 20,
      resourceId: 'r-yt-bbc-learning-english',
      kind: 'video',
      note: '6 Minute English',
    },
  ],
  notes: [{ targetId: 'w-door#1', text: 'qapı: dur', updatedAt: TS }],
  journal: [{ date: '2026-11-30', text: 'Today I learned ten words.', lang: 'en' }],
  errorNotebook: [
    { tag: 'article', ts: TS, exerciseId: 'ex-a1-01-032', given: 'an', expected: 'a', resolved: 0 },
  ],
  customItems: [{ id: 'custom-1', front: 'standup', back: 'gündəlik qısa iclas', createdAt: TS }],
  lists: [{ id: 'list-work', name: 'İş sözləri', createdAt: TS }],
  listItems: [{ listId: 'list-work', itemId: 'w-team#1', addedAt: TS }],
  writingDrafts: [{ taskId: 'ex-a1-01-034', text: 'Hi, I am Kamran.', updatedAt: TS }],
  clipFlags: [{ clipId: 'w-door#1.us', ts: TS, note: 'səs kəsilir' }],
  reflections: [
    {
      week: '2026-W48',
      date: '2026-11-29',
      confidence: 3,
      focus: 'Daha çox dinləyəcəm.',
      updatedAt: TS,
    },
  ],
};

export async function seedDatabase(db: NarDb): Promise<void> {
  for (const [name, rows] of Object.entries(sampleRows)) {
    await db.table(name).bulkPut(rows);
  }
}
