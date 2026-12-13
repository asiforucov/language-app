import { type CefrLevel, type ExerciseType } from './taxonomy';

export interface SentenceLimit {
  soft: number;
  hard: number;
}

export const SENTENCE_LIMITS: Record<CefrLevel, SentenceLimit> = {
  A0: { soft: 6, hard: 9 },
  A1: { soft: 9, hard: 13 },
  A2: { soft: 13, hard: 18 },
  B1: { soft: 18, hard: 25 },
  B2: { soft: 25, hard: 35 },
  C1: { soft: 32, hard: 45 },
};

export const COVERAGE_MIN = { story: 0.95, dialogue: 0.95, reading: 0.98 } as const;

export const MIN_EXERCISES_PER_UNIT = 25;
export const MIN_EXERCISE_TYPES_PER_UNIT = 8;
export const MAX_CONSECUTIVE_SAME_TYPE = 3;
export const MIN_MNEMONIC_SCORE = 7;
export const MAX_SONG_STRING = 400;
export const FORBIDDEN_RESOURCE_FIELDS = ['lyrics', 'script', 'transcript'] as const;

export const CONTENT_PHASE = 9;

export const EXERCISE_TYPE_PHASE: Record<ExerciseType, number> = {
  'mcq-meaning': 4,
  'mcq-reverse': 4,
  'image-pick': 4,
  'listen-pick': 4,
  'listen-type': 4,
  dictation: 9,
  'translate-type': 4,
  'cloze-type': 4,
  'cloze-choice': 4,
  'build-sentence': 4,
  reorder: 4,
  'match-pairs': 4,
  transform: 9,
  'error-spot': 4,
  'error-correct': 4,
  categorize: 9,
  'true-false': 4,
  'dialogue-choice': 4,
  'minimal-pair': 4,
  'stress-tap': 4,
  'order-events': 9,
  'explain-why': 4,
  'spell-scramble': 4,
  'speak-aloud': 4,
  shadow: 9,
  'timed-talk': 4,
  'free-write': 4,
};

export const PRODUCTION_TYPES: readonly ExerciseType[] = [
  'translate-type',
  'cloze-type',
  'build-sentence',
  'listen-type',
  'spell-scramble',
  'transform',
  'error-correct',
  'dictation',
];

export const OUTPUT_TYPES: readonly ExerciseType[] = ['speak-aloud', 'timed-talk', 'free-write'];
