export const CEFR_LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export const ACCENTS = ['us', 'uk'] as const;
export type Accent = (typeof ACCENTS)[number];

export const THEMES = [
  'business',
  'music',
  'it',
  'travel',
  'film',
  'games',
  'daily',
  'food',
  'health',
  'money',
  'culture',
  'study',
  'people',
  'home',
  'nature',
] as const;
export type Theme = (typeof THEMES)[number];

export const SKILLS = [
  'vocabulary',
  'grammar',
  'listening',
  'reading',
  'speaking',
  'writing',
  'pronunciation',
  'pragmatics',
] as const;
export type Skill = (typeof SKILLS)[number];

export const STRANDS = ['input', 'output', 'language', 'fluency'] as const;
export type Strand = (typeof STRANDS)[number];

export const CHARACTER_IDS = [
  'kamran',
  'leyla',
  'nene',
  'hannah',
  'emma',
  'marcus',
  'olivia',
  'jake',
  'tom',
  'priya',
  'daniel',
  'narrator',
  'learner',
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export const POS = [
  'noun',
  'verb',
  'adj',
  'adv',
  'pron',
  'prep',
  'conj',
  'det',
  'num',
  'interj',
  'phrasal-verb',
  'modal',
  'aux',
] as const;
export type Pos = (typeof POS)[number];

export const SOURCE_NAMES = [
  'NGSL',
  'NGSL-S',
  'BSL',
  'NAWL',
  'TSL',
  'CEFR-J',
  'OCTANOVE',
  'IPA-DICT',
  'TATOEBA',
  'VOA',
  'AUTHORED',
] as const;
export type SourceName = (typeof SOURCE_NAMES)[number];

export const EXERCISE_TYPES = [
  'mcq-meaning',
  'mcq-reverse',
  'image-pick',
  'listen-pick',
  'listen-type',
  'dictation',
  'translate-type',
  'cloze-type',
  'cloze-choice',
  'build-sentence',
  'reorder',
  'match-pairs',
  'transform',
  'error-spot',
  'error-correct',
  'categorize',
  'true-false',
  'dialogue-choice',
  'minimal-pair',
  'stress-tap',
  'order-events',
  'explain-why',
  'spell-scramble',
  'speak-aloud',
  'shadow',
  'timed-talk',
  'free-write',
] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export function cefrIndex(level: CefrLevel): number {
  return CEFR_LEVELS.indexOf(level);
}

export function compareCefr(a: CefrLevel, b: CefrLevel): number {
  return cefrIndex(a) - cefrIndex(b);
}
