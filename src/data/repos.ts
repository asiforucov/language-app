import Dexie from 'dexie';
import type { NarDb } from './db';
import type {
  ActivityRow,
  Attempt,
  Card,
  LessonState,
  Profile,
  ReviewLogRow,
  Streak,
  UnitProgress,
} from './schemas';

export function createRepos(db: NarDb) {
  return {
    cards: {
      get: (id: string) => db.cards.get(id),
      put: (card: Card) => db.cards.put(card),
      bulkPut: (cards: Card[]) => db.cards.bulkPut(cards),
      byItem: (itemId: string) => db.cards.where('itemId').equals(itemId).toArray(),
      dueNow: (nowIso: string, limit: number) =>
        db.cards
          .where('[suspended+due]')
          .between([0, Dexie.minKey], [0, nowIso], true, true)
          .limit(limit)
          .toArray(),
      countDue: (nowIso: string) =>
        db.cards
          .where('[suspended+due]')
          .between([0, Dexie.minKey], [0, nowIso], true, true)
          .count(),
    },
    logs: {
      addReview: (row: ReviewLogRow) => db.reviewLogs.add(row),
      addAttempt: (row: Attempt) => db.attempts.add(row),
      attemptsFor: (exerciseId: string) =>
        db.attempts.where('exerciseId').equals(exerciseId).toArray(),
    },
    profile: {
      get: () => db.profile.get('me'),
      save: (profile: Profile) => db.profile.put(profile),
    },
    streak: {
      get: () => db.streak.get('me'),
      save: (streak: Streak) => db.streak.put(streak),
    },
    activity: {
      get: (date: string) => db.activity.get(date),
      between: (from: string, to: string) =>
        db.activity.where('date').between(from, to, true, true).toArray(),
      save: (row: ActivityRow) => db.activity.put(row),
    },
    unitProgress: {
      get: (unitId: string) => db.unitProgress.get(unitId),
      save: (progress: UnitProgress) => db.unitProgress.put(progress),
      all: () => db.unitProgress.toArray(),
    },
    lessonState: {
      get: (lessonId: string) => db.lessonState.get(lessonId),
      save: (state: LessonState) => db.lessonState.put(state),
      clear: (lessonId: string) => db.lessonState.delete(lessonId),
    },
  };
}

export type Repos = ReturnType<typeof createRepos>;
