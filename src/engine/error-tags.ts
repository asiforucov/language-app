export const ERROR_TAGS = [
  'article',
  'pronoun-gender',
  'word-order',
  'be-missing',
  'agreement',
  'have-there',
  'plural',
  'third-person-s',
  'do-support',
  'question-form',
  'tense-simple-continuous',
  'tense-perfect',
  'tense-past',
  'tense-future',
  'preposition',
  'countability',
  'comparative',
  'double-negative',
  'intensifier',
  'verb-pattern',
  'relative-clause',
  'reported-speech',
  'conditional',
  'passive',
  'modal',
  'for-since',
  'possessive',
  'collocation',
  'politeness',
  'register',
  'spelling',
  'word-stress',
  'sound-th',
  'sound-w-v',
  'sound-vowel-length',
  'sound-final-voicing',
  'vocabulary',
  'listening',
  'other',
] as const;

export type ErrorTag = (typeof ERROR_TAGS)[number];

const TAG_SET: ReadonlySet<string> = new Set(ERROR_TAGS);

export function isErrorTag(value: string): value is ErrorTag {
  return TAG_SET.has(value);
}
