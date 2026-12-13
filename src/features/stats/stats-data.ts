import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Attempt, Card } from '@/data/schemas';
import { localDateKey, type DateKey } from '@/engine/dates';
import { isKnown, skillMastery, type SkillItem } from '@/engine/mastery';
import { forecastLoad } from '@/engine/srs';
import {
  heatmap,
  hoursDone,
  hoursPerDay,
  levelForecast,
  RETENTION_DAYS,
  trueRetention,
  weeklyStrands,
  type HeatCell,
  type LevelForecast,
  type Retention,
  type WeekBar,
} from '@/engine/stats';
import { CEFR_LEVELS, cefrIndex, type CefrLevel, type Skill } from '@/engine/taxonomy';
import { levelProgress, rankIndex } from '@/engine/xp';
import { emptyStreak, settle } from '@/engine/streak';
import { localTimeZone } from '@/lib/time-zone';
import { itemMasteries, type ItemMastery } from '../progress/mastery-data';

export interface UnitGoal {
  unitId: string;
  text: string;
  done: boolean;
}

export interface LevelGoals {
  level: CefrLevel;
  stamped: boolean;
  goals: { index: number; text: string; done: boolean }[];
  units: UnitGoal[];
}

export interface StatsModel {
  today: DateKey;
  level: CefrLevel;
  unitsDone: number;
  unitsTotal: number;
  words: { known: number; learning: number };
  chunks: { known: number; learning: number };
  grammarMet: number;
  hours: number;
  daysActive: number;
  xp: { total: number; level: number; rank: number; into: number; needed: number };
  streak: { current: number; longest: number };
  skills: Partial<Record<Skill, number>>;
  heat: HeatCell[][];
  weeks: WeekBar[];
  retention: Retention;
  forecast: { date: DateKey; due: number }[];
  pace: LevelForecast & { perDay: number; hours: number };
  goals: LevelGoals[];
}

export type StatsLoader = Pick<ContentLoader, 'levels' | 'unitSummaries' | 'unit'>;

const LOG_DAYS = 120;

function band(items: readonly ItemMastery[], kind: Card['itemKind']) {
  const own = items.filter((item) => item.kind === kind && item.mastery > 0);
  const known = own.filter((item) => isKnown(item.mastery)).length;
  return { known, learning: own.length - known };
}

async function attemptSkills(
  attempts: readonly Attempt[],
  loader: StatsLoader,
): Promise<SkillItem[]> {
  const units = [...new Set(attempts.map((attempt) => attempt.unitId).filter(Boolean))];
  const meta = new Map<string, { skill: Skill; level: CefrLevel }>();
  for (const unitId of units) {
    const unit = unitId ? await loader.unit(unitId) : null;
    for (const exercise of unit?.exercises ?? []) {
      meta.set(exercise.id, { skill: exercise.skill, level: exercise.cefr });
    }
  }
  const byExercise = new Map<string, Attempt[]>();
  for (const attempt of attempts) {
    byExercise.set(attempt.exerciseId, [...(byExercise.get(attempt.exerciseId) ?? []), attempt]);
  }
  const items: SkillItem[] = [];
  for (const [exerciseId, list] of byExercise) {
    const info = meta.get(exerciseId);
    if (!info) continue;
    const last = list.sort((a, b) => a.ts.localeCompare(b.ts)).slice(-3);
    const mastery =
      last.reduce((sum, attempt) => sum + (attempt.partial ?? (attempt.correct ? 1 : 0)), 0) /
      last.length;
    const newest = last.at(-1);
    items.push({
      skill: info.skill,
      level: info.level,
      mastery,
      lastSeen: new Date(newest?.ts ?? Date.now()),
    });
  }
  return items;
}

function stampedLevels(value: unknown): Set<string> {
  if (typeof value !== 'object' || value === null) return new Set();
  return new Set(Object.keys(value));
}

function ticked(value: unknown): Set<string> {
  return new Set(Array.isArray(value) ? value.filter((entry) => typeof entry === 'string') : []);
}

export async function loadStats(
  db: NarDb,
  loader: StatsLoader,
  now: Date = new Date(),
): Promise<StatsModel> {
  const timeZone = localTimeZone();
  const today = localDateKey(now, timeZone);
  const since = new Date(now.getTime() - LOG_DAYS * 86_400_000).toISOString();
  const [
    cards,
    logs,
    attempts,
    activity,
    immersion,
    streakRow,
    progress,
    profile,
    xpRows,
    levels,
    summaries,
    stampRow,
    goalRow,
  ] = await Promise.all([
    db.cards.toArray(),
    db.reviewLogs.where('ts').aboveOrEqual(since).toArray(),
    db.attempts.where('ts').aboveOrEqual(since).toArray(),
    db.activity.toArray(),
    db.immersionLog.toArray(),
    db.streak.get('me'),
    db.unitProgress.toArray(),
    db.profile.get('me'),
    db.xpLedger.toArray(),
    loader.levels(),
    loader.unitSummaries(),
    db.settings.get('stamps'),
    db.settings.get('canDo'),
  ]);
  const items = itemMasteries(cards, logs, now);
  const vocabulary: SkillItem[] = items
    .filter((item) => item.kind === 'word' && item.lastSeen !== null)
    .map((item) => ({
      skill: 'vocabulary',
      level: item.level,
      mastery: item.mastery,
      lastSeen: item.lastSeen ?? now,
    }));
  const skills = skillMastery([...vocabulary, ...(await attemptSkills(attempts, loader))], now);

  const done = new Set(
    progress.filter((row) => row.completedAt !== undefined).map((row) => row.unitId),
  );
  const reachedLevels = [
    profile?.startLevel ?? 'A0',
    ...progress
      .filter((row) => row.lessonsDone.length > 0 || row.completedAt !== undefined)
      .map((row) => /^u-(a0|a1|a2|b1|b2|c1)-/.exec(row.unitId)?.[1]?.toUpperCase()),
  ].filter((level): level is CefrLevel => CEFR_LEVELS.some((known) => known === level));
  const level = reachedLevels.reduce<CefrLevel>(
    (best, next) => (cefrIndex(next) > cefrIndex(best) ? next : best),
    'A0',
  );
  const levelUnits = summaries.filter((unit) => unit.level === level);
  const grammarMet = new Set<string>();
  for (const unitId of done) {
    for (const id of (await loader.unit(unitId))?.grammarIds ?? []) grammarMet.add(id);
  }

  const total = xpRows.reduce((sum, row) => sum + row.amount, 0);
  const xp = levelProgress(total);
  const streak = settle(streakRow ?? emptyStreak(), now, timeZone);
  const perDay = hoursPerDay(activity, immersion, today);
  const hours = hoursDone(activity, immersion);
  const stamped = stampedLevels(stampRow?.value);
  const self = ticked(goalRow?.value);
  const goals: LevelGoals[] = levels
    .filter((entry) => cefrIndex(entry.id) <= cefrIndex(level))
    .map((entry) => ({
      level: entry.id,
      stamped: stamped.has(entry.id),
      goals: entry.canDoAz.map((text, index) => ({
        index,
        text,
        done: stamped.has(entry.id) || self.has(`${entry.id}:${index}`),
      })),
      units: summaries
        .filter((unit) => unit.level === entry.id)
        .map((unit) => ({
          unitId: unit.id,
          text: unit.canDoAz[0] ?? unit.titleAz,
          done: done.has(unit.id),
        })),
    }));

  return {
    today,
    level,
    unitsDone: levelUnits.filter((unit) => done.has(unit.id)).length,
    unitsTotal: levels.find((entry) => entry.id === level)?.unitIds.length ?? levelUnits.length,
    words: band(items, 'word'),
    chunks: band(items, 'chunk'),
    grammarMet: grammarMet.size,
    hours,
    daysActive: activity.filter((row) => row.minutes > 0).length,
    xp: { total, level: xp.level, rank: rankIndex(xp.level), into: xp.into, needed: xp.needed },
    streak: { current: streak.current, longest: streakRow?.longest ?? streak.current },
    skills,
    heat: heatmap(activity, today),
    weeks: weeklyStrands(activity, today),
    retention: trueRetention(logs, new Date(now.getTime() - RETENTION_DAYS * 86_400_000)),
    forecast: forecastLoad(cards, now, timeZone, 14),
    pace: { ...levelForecast(level, hours, perDay, today), perDay, hours },
    goals,
  };
}
