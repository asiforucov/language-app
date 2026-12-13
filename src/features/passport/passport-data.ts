import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Achievement, Level } from '@/data/schemas';
import { parseRule, ruleProgress, type RuleProgress } from '@/engine/achievements';
import { CEFR_LEVELS, type CefrLevel } from '@/engine/taxonomy';
import { loadProgress } from '../gamification/progress-data';
import { templateTasks } from '../labs/write-data';
import { loadStamps, type StampRecord } from './stamps';

export type PassportLoader = Pick<ContentLoader, 'levels' | 'checkpoint' | 'achievements'>;

export interface WritingSample {
  text: string;
  ts: string;
}

export interface PassportPage {
  level: Level;
  stamp: StampRecord | null;
  hasCheckpoint: boolean;
  goals: { done: number; total: number };
  first: WritingSample | null;
  latest: WritingSample | null;
}

export interface AchievementView {
  def: Achievement;
  earnedAt: string | null;
  progress: RuleProgress | null;
}

export interface PassportData {
  pages: PassportPage[];
  achievements: AchievementView[];
  name: string | null;
}

export function levelOfTask(id: string): CefrLevel | null {
  const unit = /^ex-(a0|a1|a2|b1|b2|c1)-/.exec(id)?.[1]?.toUpperCase();
  const found = CEFR_LEVELS.find((level) => level === unit);
  if (found) return found;
  return templateTasks().find((task) => task.id === id)?.level ?? null;
}

function ticked(value: unknown): Set<string> {
  return new Set(Array.isArray(value) ? value.filter((entry) => typeof entry === 'string') : []);
}

export async function loadPassport(
  db: NarDb,
  loader: PassportLoader,
  now: Date,
): Promise<PassportData> {
  const [levels, stamps, attempts, goalRow, defs, earnedRows, profile] = await Promise.all([
    loader.levels(),
    loadStamps(db),
    db.attempts.filter((attempt) => attempt.type === 'free-write').toArray(),
    db.settings.get('canDo'),
    loader.achievements(),
    db.achievements.toArray(),
    db.profile.get('me'),
  ]);
  const checkpoints = await Promise.all(levels.map((level) => loader.checkpoint(level.id)));
  const self = ticked(goalRow?.value);
  const writing = new Map<CefrLevel, WritingSample[]>();
  for (const attempt of [...attempts].sort((a, b) => a.ts.localeCompare(b.ts))) {
    const level = levelOfTask(attempt.exerciseId);
    if (!level || attempt.given.trim() === '') continue;
    writing.set(level, [...(writing.get(level) ?? []), { text: attempt.given, ts: attempt.ts }]);
  }
  const pages = levels.map<PassportPage>((level, index) => {
    const stamp = stamps[level.id] ?? null;
    const total = level.canDoAz.length;
    const own = level.canDoAz.filter((_, goal) => self.has(`${level.id}:${goal}`)).length;
    const samples = writing.get(level.id) ?? [];
    return {
      level,
      stamp,
      hasCheckpoint: checkpoints[index] !== null && checkpoints[index] !== undefined,
      goals: { done: stamp ? total : own, total },
      first: samples[0] ?? null,
      latest: samples.length > 1 ? (samples.at(-1) ?? null) : null,
    };
  });
  const earned = new Map(earnedRows.map((row) => [row.id, row.earnedAt]));
  const progress = defs.length > 0 ? await loadProgress(db, now) : null;
  const achievements = defs.map<AchievementView>((def) => {
    const rule = parseRule(def.rule);
    return {
      def,
      earnedAt: earned.get(def.id) ?? null,
      progress: rule && progress ? ruleProgress(rule, progress) : null,
    };
  });
  return { pages, achievements, name: profile?.name ?? null };
}
