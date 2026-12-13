import type { NarDb } from '@/data/db';
import type { Progress } from '@/engine/achievements';
import { localHour } from '@/engine/dates';
import type { ExerciseType } from '@/engine/taxonomy';
import { localTimeZone } from '@/lib/time-zone';
import { loadGameStats } from '../games/game-data';
import { itemMasteries, knownWords } from '../progress/mastery-data';

const LOG_DAYS = 120;
const NIGHT_END = 5;

function keysOf(value: unknown): Set<string> {
  return typeof value === 'object' && value !== null ? new Set(Object.keys(value)) : new Set();
}

export async function loadProgress(db: NarDb, now: Date): Promise<Progress> {
  const timeZone = localTimeZone();
  const since = new Date(now.getTime() - LOG_DAYS * 86_400_000).toISOString();
  const [cards, logs, attempts, units, missions, streak, immersion, lessonRows, stamps, games] =
    await Promise.all([
      db.cards.toArray(),
      db.reviewLogs.where('ts').aboveOrEqual(since).toArray(),
      db.attempts.toArray(),
      db.unitProgress.toArray(),
      db.missions.toArray(),
      db.streak.get('me'),
      db.immersionLog.toArray(),
      db.xpLedger.where('source').startsWith('lesson:').toArray(),
      db.settings.get('stamps'),
      loadGameStats(db),
    ]);

  const fullMissionsByMonth: Record<string, number> = {};
  for (const mission of missions) {
    if (mission.blocks.length === 0 || !mission.blocks.every((block) => block.status === 'done')) {
      continue;
    }
    const month = mission.date.slice(0, 7);
    fullMissionsByMonth[month] = (fullMissionsByMonth[month] ?? 0) + 1;
  }

  const answersByType: Partial<Record<ExerciseType, number>> = {};
  const soundPairs: Record<string, number> = {};
  for (const attempt of attempts) {
    if (attempt.type) answersByType[attempt.type] = (answersByType[attempt.type] ?? 0) + 1;
    const sound = /^lab-sound-([a-z0-9-]+?)-[a-z0-9]+-\d+$/.exec(attempt.exerciseId)?.[1];
    if (sound && attempt.correct) soundPairs[sound] = (soundPairs[sound] ?? 0) + 1;
  }

  const gameAnswers: Record<string, number> = {};
  for (const [game, totals] of Object.entries(games)) gameAnswers[game] = totals.right;

  return {
    lessons: units.reduce((sum, row) => sum + row.lessonsDone.length, 0),
    units: units.filter((row) => row.completedAt !== undefined).length,
    stamps: keysOf(stamps?.value),
    wordsKnown: knownWords(itemMasteries(cards, logs, now)),
    longestStreak: Math.max(streak?.longest ?? 0, streak?.current ?? 0),
    fullMissionsByMonth,
    answersByType,
    perfectBoss: units.some((row) => row.bossScore === 1),
    reviewWindow: (days) => {
      const from = now.getTime() - days * 86_400_000;
      const inside = logs.filter((log) => new Date(log.ts).getTime() >= from);
      return { answers: inside.length, correct: inside.filter((log) => log.rating >= 2).length };
    },
    soundPairs,
    gameAnswers,
    immersionHours: immersion.reduce((sum, row) => sum + row.minutes, 0) / 60,
    nightLesson: lessonRows.some((row) => localHour(new Date(row.ts), timeZone) < NIGHT_END),
    writingTasks: answersByType['free-write'] ?? 0,
  };
}
