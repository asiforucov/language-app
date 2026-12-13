import type { Exercise } from '@/data/schemas';
import type { DictKey } from '@/i18n/dictionary';

export type GameId = 'speed' | 'hunt' | 'duel' | 'trap' | 'article' | 'lego' | 'train' | 'falling';

export type GameMode = 'choice' | 'tiles' | 'falling';

export interface GameInfo {
  id: GameId;
  mode: GameMode;
  seconds: number;
  minItems: number;
}

export const GAMES: readonly GameInfo[] = [
  { id: 'speed', mode: 'choice', seconds: 60, minItems: 8 },
  { id: 'train', mode: 'tiles', seconds: 90, minItems: 3 },
  { id: 'falling', mode: 'falling', seconds: 60, minItems: 6 },
  { id: 'hunt', mode: 'choice', seconds: 60, minItems: 8 },
  { id: 'trap', mode: 'choice', seconds: 60, minItems: 3 },
  { id: 'duel', mode: 'choice', seconds: 45, minItems: 8 },
  { id: 'article', mode: 'choice', seconds: 60, minItems: 6 },
  { id: 'lego', mode: 'choice', seconds: 60, minItems: 4 },
];

export const GAME_COPY: Record<GameId, { title: DictKey; body: DictKey }> = {
  speed: { title: 'games.speed.title', body: 'games.speed.body' },
  train: { title: 'games.train.title', body: 'games.train.body' },
  falling: { title: 'games.falling.title', body: 'games.falling.body' },
  hunt: { title: 'games.hunt.title', body: 'games.hunt.body' },
  trap: { title: 'games.trap.title', body: 'games.trap.body' },
  duel: { title: 'games.duel.title', body: 'games.duel.body' },
  article: { title: 'games.article.title', body: 'games.article.body' },
  lego: { title: 'games.lego.title', body: 'games.lego.body' },
};

export function gameInfo(id: string): GameInfo | undefined {
  return GAMES.find((game) => game.id === id);
}

export const BASE_POINTS = 10;
export const MAX_MULTIPLIER = 3;

export function multiplier(streak: number): number {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(streak / 3) * 0.5);
}

export interface Missed {
  id: string;
  itemId: string | undefined;
  prompt: string;
  answer: string;
}

export interface Tally {
  score: number;
  streak: number;
  bestStreak: number;
  right: number;
  wrong: number;
  missed: Missed[];
}

export const EMPTY_TALLY: Tally = {
  score: 0,
  streak: 0,
  bestStreak: 0,
  right: 0,
  wrong: 0,
  missed: [],
};

export function applyAnswer(tally: Tally, correct: boolean, missed?: Missed): Tally {
  if (!correct) {
    return {
      ...tally,
      streak: 0,
      wrong: tally.wrong + 1,
      missed: missed ? [...tally.missed, missed] : tally.missed,
    };
  }
  const streak = tally.streak + 1;
  return {
    ...tally,
    score: tally.score + BASE_POINTS * multiplier(tally.streak),
    streak,
    bestStreak: Math.max(tally.bestStreak, streak),
    right: tally.right + 1,
  };
}

export function accuracyOf(tally: Tally): number {
  const answered = tally.right + tally.wrong;
  return answered === 0 ? 0 : tally.right / answered;
}

export interface ScoreBook {
  best: Partial<Record<GameId, number>>;
}

export function isRecord(tally: Tally, previousBest: number | undefined): boolean {
  return tally.score > 0 && tally.score > (previousBest ?? 0);
}

export function missedFromExercise(exercise: Exercise, prompt: string, answer: string): Missed {
  return { id: exercise.id, itemId: exercise.targets[0], prompt, answer };
}

export function promptOf(exercise: Exercise): string {
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'image-pick':
      return exercise.stem.en;
    case 'mcq-reverse':
      return exercise.stem.az;
    case 'listen-pick':
      return exercise.audioText;
    case 'minimal-pair':
      return exercise.pair.join(' / ');
    case 'cloze-choice':
      return `${exercise.before}___${exercise.after}`.trim();
    case 'build-sentence':
      return exercise.az ?? exercise.accepted[0]?.join(' ') ?? '';
    default:
      return exercise.id;
  }
}
