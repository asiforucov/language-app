import { CEFR_LEVELS, EXERCISE_TYPES, type CefrLevel, type ExerciseType } from './taxonomy';

export type AchievementRule =
  | { kind: 'lessons'; count: number }
  | { kind: 'units'; count: number }
  | { kind: 'stamp'; level: CefrLevel }
  | { kind: 'words-known'; count: number }
  | { kind: 'streak'; days: number }
  | { kind: 'full-missions-in-month'; count: number }
  | { kind: 'answers'; types: readonly ExerciseType[]; count: number }
  | { kind: 'perfect-boss' }
  | { kind: 'review-accuracy'; days: number; min: number; minAnswers: number }
  | { kind: 'sound-pairs'; sound: string; count: number }
  | { kind: 'game-answers'; game: string; count: number }
  | { kind: 'immersion-hours'; hours: number }
  | { kind: 'night-lesson' }
  | { kind: 'writing-tasks'; count: number };

export const ACHIEVEMENT_GROUPS = [
  'journey',
  'words',
  'consistency',
  'skills',
  'accuracy',
  'sounds',
  'grammar',
  'immersion',
  'secret',
] as const;

export type AchievementGroup = (typeof ACHIEVEMENT_GROUPS)[number];

export const ACHIEVEMENT_ICONS = [
  'footprints',
  'stamp',
  'map',
  'book-open',
  'languages',
  'flame',
  'calendar-check',
  'target',
  'headphones',
  'mic',
  'pen-line',
  'message-square',
  'award',
  'trophy',
  'star',
  'sparkles',
  'moon',
  'gamepad-2',
  'ear',
  'zap',
  'shield-check',
  'sprout',
  'layers',
  'repeat',
  'flag',
  'clock',
  'graduation-cap',
  'compass',
] as const;

export type AchievementIcon = (typeof ACHIEVEMENT_ICONS)[number];

export interface ReviewWindow {
  answers: number;
  correct: number;
}

export interface Progress {
  lessons: number;
  units: number;
  stamps: ReadonlySet<string>;
  wordsKnown: number;
  longestStreak: number;
  fullMissionsByMonth: Readonly<Record<string, number>>;
  answersByType: Readonly<Partial<Record<ExerciseType, number>>>;
  perfectBoss: boolean;
  reviewWindow: (days: number) => ReviewWindow;
  soundPairs: Readonly<Record<string, number>>;
  gameAnswers: Readonly<Record<string, number>>;
  immersionHours: number;
  nightLesson: boolean;
  writingTasks: number;
}

export function emptyProgress(): Progress {
  return {
    lessons: 0,
    units: 0,
    stamps: new Set(),
    wordsKnown: 0,
    longestStreak: 0,
    fullMissionsByMonth: {},
    answersByType: {},
    perfectBoss: false,
    reviewWindow: () => ({ answers: 0, correct: 0 }),
    soundPairs: {},
    gameAnswers: {},
    immersionHours: 0,
    nightLesson: false,
    writingTasks: 0,
  };
}

const TYPE_SET: ReadonlySet<string> = new Set(EXERCISE_TYPES);

function whole(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

function word(value: unknown): string | null {
  return typeof value === 'string' && /^[a-z][a-z0-9-]*$/.test(value) ? value : null;
}

export function parseRule(raw: unknown): AchievementRule | null {
  if (typeof raw !== 'object' || raw === null || !('kind' in raw)) return null;
  const rule = raw as Record<string, unknown>;
  const count = whole(rule['count']);
  switch (rule['kind']) {
    case 'lessons':
    case 'units':
    case 'words-known':
    case 'full-missions-in-month':
    case 'writing-tasks':
      return count === null ? null : { kind: rule['kind'], count };
    case 'streak': {
      const days = whole(rule['days']);
      return days === null ? null : { kind: 'streak', days };
    }
    case 'stamp': {
      const level = CEFR_LEVELS.find((candidate) => candidate === rule['level']);
      return level === undefined ? null : { kind: 'stamp', level };
    }
    case 'answers': {
      const types = rule['types'];
      if (
        count === null ||
        !Array.isArray(types) ||
        types.length === 0 ||
        !types.every((type): type is ExerciseType => typeof type === 'string' && TYPE_SET.has(type))
      ) {
        return null;
      }
      return { kind: 'answers', types, count };
    }
    case 'perfect-boss':
    case 'night-lesson':
      return { kind: rule['kind'] };
    case 'review-accuracy': {
      const days = whole(rule['days']);
      const answers = whole(rule['minAnswers']);
      const min = rule['min'];
      if (days === null || answers === null || typeof min !== 'number' || min <= 0 || min > 1) {
        return null;
      }
      return { kind: 'review-accuracy', days, min, minAnswers: answers };
    }
    case 'sound-pairs': {
      const sound = word(rule['sound']);
      return sound === null || count === null ? null : { kind: 'sound-pairs', sound, count };
    }
    case 'game-answers': {
      const game = word(rule['game']);
      return game === null || count === null ? null : { kind: 'game-answers', game, count };
    }
    case 'immersion-hours': {
      const hours = whole(rule['hours']);
      return hours === null ? null : { kind: 'immersion-hours', hours };
    }
    default:
      return null;
  }
}

export interface RuleProgress {
  value: number;
  target: number;
}

const flag = (on: boolean): RuleProgress => ({ value: on ? 1 : 0, target: 1 });

export function ruleProgress(rule: AchievementRule, progress: Progress): RuleProgress {
  switch (rule.kind) {
    case 'lessons':
      return { value: progress.lessons, target: rule.count };
    case 'units':
      return { value: progress.units, target: rule.count };
    case 'words-known':
      return { value: progress.wordsKnown, target: rule.count };
    case 'writing-tasks':
      return { value: progress.writingTasks, target: rule.count };
    case 'streak':
      return { value: progress.longestStreak, target: rule.days };
    case 'stamp':
      return flag(progress.stamps.has(rule.level));
    case 'full-missions-in-month':
      return {
        value: Math.max(0, ...Object.values(progress.fullMissionsByMonth)),
        target: rule.count,
      };
    case 'answers':
      return {
        value: rule.types.reduce((sum, type) => sum + (progress.answersByType[type] ?? 0), 0),
        target: rule.count,
      };
    case 'perfect-boss':
      return flag(progress.perfectBoss);
    case 'night-lesson':
      return flag(progress.nightLesson);
    case 'review-accuracy': {
      const recent = progress.reviewWindow(rule.days);
      return flag(recent.answers >= rule.minAnswers && recent.correct / recent.answers >= rule.min);
    }
    case 'sound-pairs':
      return { value: progress.soundPairs[rule.sound] ?? 0, target: rule.count };
    case 'game-answers':
      return { value: progress.gameAnswers[rule.game] ?? 0, target: rule.count };
    case 'immersion-hours':
      return { value: progress.immersionHours, target: rule.hours };
  }
}

export function isEarned(rule: AchievementRule, progress: Progress): boolean {
  const { value, target } = ruleProgress(rule, progress);
  return value >= target;
}

export interface AchievementDef {
  id: string;
  rule: unknown;
}

export function newlyEarned(
  defs: readonly AchievementDef[],
  progress: Progress,
  already: ReadonlySet<string>,
): string[] {
  return defs
    .filter((def) => {
      if (already.has(def.id)) return false;
      const rule = parseRule(def.rule);
      return rule !== null && isEarned(rule, progress);
    })
    .map((def) => def.id);
}
