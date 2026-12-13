import type { Exercise } from '@/data/schemas';
import type { ErrorTag } from './error-tags';
import { editDistance, isTypo, normaliseText, tokens, type NormaliseOptions } from './normalise';

export type Response =
  | { kind: 'choice'; index: number }
  | { kind: 'text'; text: string }
  | { kind: 'tiles'; tiles: string[] }
  | { kind: 'order'; order: number[] }
  | { kind: 'pairs'; pairs: [string, string][] }
  | { kind: 'spot'; index: number; text?: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'placement'; placement: Record<string, string> }
  | { kind: 'self'; rating: 1 | 2 | 3 | 4 }
  | { kind: 'write'; text: string };

export type Status = 'correct' | 'almost' | 'wrong';

export type DiffType = 'equal' | 'misspelled' | 'wrong' | 'missing' | 'extra';

export interface DiffToken {
  type: DiffType;
  expected?: string;
  actual?: string;
}

export interface CheckResult {
  status: Status;
  correct: boolean;
  score: number;
  errorTags: ErrorTag[];
  typo: boolean;
  expected: string;
  wrongExplain?: string;
  diff?: DiffToken[];
  selfRated?: boolean;
}

export interface CheckOptions {
  optionalArticles?: boolean;
}

const SIMILAR_LIMIT = 2;

function result(
  status: Status,
  score: number,
  exercise: Exercise,
  expected: string,
  extra: Partial<CheckResult> = {},
): CheckResult {
  const failed = status === 'wrong';
  const tags: ErrorTag[] = failed ? [...(exercise.errorTags ?? [])] : [];
  if (status === 'almost') tags.push('spelling');
  return {
    status,
    correct: status !== 'wrong',
    score: Math.max(0, Math.min(1, score)),
    errorTags: tags,
    typo: status === 'almost',
    expected,
    ...extra,
  };
}

export function diffTokens(expected: readonly string[], actual: readonly string[]): DiffToken[] {
  const rows = expected.length + 1;
  const cols = actual.length + 1;
  const cost: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  const swap = (a: string, b: string): number => {
    if (a === b) return 0;
    return editDistance(a, b) <= SIMILAR_LIMIT && Math.min(a.length, b.length) >= 3 ? 0.6 : 1.4;
  };
  for (let i = 0; i < rows; i += 1) (cost[i] as number[])[0] = i;
  for (let j = 0; j < cols; j += 1) (cost[0] as number[])[j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      (cost[i] as number[])[j] = Math.min(
        ((cost[i - 1] as number[])[j] as number) + 1,
        ((cost[i] as number[])[j - 1] as number) + 1,
        ((cost[i - 1] as number[])[j - 1] as number) +
          swap(expected[i - 1] as string, actual[j - 1] as string),
      );
    }
  }
  const out: DiffToken[] = [];
  let i = expected.length;
  let j = actual.length;
  while (i > 0 || j > 0) {
    const here = (cost[i] as number[])[j] as number;
    if (i > 0 && j > 0) {
      const a = expected[i - 1] as string;
      const b = actual[j - 1] as string;
      const diagonal = ((cost[i - 1] as number[])[j - 1] as number) + swap(a, b);
      if (Math.abs(here - diagonal) < 1e-9) {
        if (a === b) out.push({ type: 'equal', expected: a, actual: b });
        else if (swap(a, b) < 1) out.push({ type: 'misspelled', expected: a, actual: b });
        else out.push({ type: 'wrong', expected: a, actual: b });
        i -= 1;
        j -= 1;
        continue;
      }
    }
    if (i > 0 && Math.abs(here - (((cost[i - 1] as number[])[j] as number) + 1)) < 1e-9) {
      out.push({ type: 'missing', expected: expected[i - 1] });
      i -= 1;
    } else {
      out.push({ type: 'extra', actual: actual[j - 1] });
      j -= 1;
    }
  }
  return out.reverse();
}

export function diffScore(diff: readonly DiffToken[], expectedLength: number): number {
  if (expectedLength === 0) return diff.length === 0 ? 1 : 0;
  let penalty = 0;
  for (const part of diff) {
    if (part.type === 'missing' || part.type === 'wrong') penalty += 1;
    else if (part.type === 'extra' || part.type === 'misspelled') penalty += 0.5;
  }
  return Math.max(0, 1 - penalty / expectedLength);
}

function classifyText(
  accepted: readonly string[],
  given: string,
  options: NormaliseOptions,
): { status: Status; score: number; diff: DiffToken[]; best: string } {
  const actual = tokens(given, options);
  let best: { status: Status; score: number; diff: DiffToken[]; best: string } | null = null;
  for (const candidate of accepted) {
    const target = tokens(candidate, options);
    const diff = diffTokens(target, actual);
    const exact = diff.every((part) => part.type === 'equal');
    const slips = diff.filter((part) => part.type === 'misspelled');
    const onlySlips = diff.every((part) => part.type === 'equal' || part.type === 'misspelled');
    const tolerated =
      onlySlips && slips.length === 1 && isTypo(slips[0]?.expected ?? '', slips[0]?.actual ?? '');
    const status: Status = exact ? 'correct' : tolerated ? 'almost' : 'wrong';
    const score =
      status === 'wrong' ? diffScore(diff, target.length) : status === 'almost' ? 0.9 : 1;
    const entry = { status, score, diff, best: candidate };
    const rank = (value: Status) => (value === 'correct' ? 2 : value === 'almost' ? 1 : 0);
    if (
      !best ||
      rank(status) > rank(best.status) ||
      (rank(status) === rank(best.status) && score > best.score)
    ) {
      best = entry;
    }
  }
  return best ?? { status: 'wrong', score: 0, diff: [], best: '' };
}

function textResult(
  exercise: Exercise,
  accepted: readonly string[],
  given: string,
  options: CheckOptions,
): CheckResult {
  const outcome = classifyText(accepted, given, {
    optionalArticles: options.optionalArticles ?? false,
  });
  return result(outcome.status, outcome.score, exercise, accepted[0] ?? '', { diff: outcome.diff });
}

function choiceResult(
  exercise: Exercise,
  answer: number,
  options: readonly string[],
  wrongAz: Record<string, string> | undefined,
  index: number,
): CheckResult {
  const expected = options[answer] ?? '';
  if (index === answer) return result('correct', 1, exercise, expected);
  const explain = wrongAz?.[String(index)];
  return result('wrong', 0, exercise, expected, explain ? { wrongExplain: explain } : {});
}

function longestCommonSubsequence(a: readonly string[], b: readonly string[]): number {
  let previous = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [0];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] =
        a[i - 1] === b[j - 1]
          ? (previous[j - 1] as number) + 1
          : Math.max(previous[j] as number, current[j - 1] as number);
    }
    previous = current;
  }
  return previous[b.length] as number;
}

function mismatch(exercise: Exercise, response: Response): never {
  throw new TypeError(`Response "${response.kind}" does not fit exercise type "${exercise.type}"`);
}

export function checkAnswer(
  exercise: Exercise,
  response: Response,
  options: CheckOptions = {},
): CheckResult {
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'mcq-reverse':
    case 'listen-pick':
    case 'cloze-choice':
    case 'dialogue-choice':
    case 'explain-why': {
      if (response.kind !== 'choice') return mismatch(exercise, response);
      const wrong = 'wrongAz' in exercise ? exercise.wrongAz : undefined;
      return choiceResult(exercise, exercise.answer, exercise.options, wrong, response.index);
    }
    case 'image-pick': {
      if (response.kind !== 'choice') return mismatch(exercise, response);
      const labels = exercise.options.map((option) => option.altAz);
      return choiceResult(exercise, exercise.answer, labels, undefined, response.index);
    }
    case 'listen-type': {
      if (response.kind !== 'text') return mismatch(exercise, response);
      return textResult(exercise, exercise.accepted, response.text, options);
    }
    case 'dictation': {
      if (response.kind !== 'text') return mismatch(exercise, response);
      return textResult(exercise, exercise.accepted ?? [exercise.text], response.text, options);
    }
    case 'translate-type':
    case 'cloze-type':
    case 'transform': {
      if (response.kind !== 'text') return mismatch(exercise, response);
      return textResult(exercise, exercise.accepted, response.text, options);
    }
    case 'build-sentence': {
      if (response.kind !== 'tiles') return mismatch(exercise, response);
      const given = response.tiles.map((tile) => normaliseText(tile)).join(' ');
      const match = exercise.accepted.find(
        (sequence) => sequence.map((tile) => normaliseText(tile)).join(' ') === given,
      );
      const reference = exercise.accepted[0] ?? [];
      if (match) return result('correct', 1, exercise, match.join(' '));
      const score =
        longestCommonSubsequence(
          reference.map((t) => normaliseText(t)),
          response.tiles.map((t) => normaliseText(t)),
        ) / Math.max(reference.length, 1);
      return result('wrong', score * 0.5, exercise, reference.join(' '));
    }
    case 'reorder': {
      if (response.kind !== 'order') return mismatch(exercise, response);
      const correct = exercise.accepted.some(
        (order) =>
          order.length === response.order.length &&
          order.every((value, i) => value === response.order[i]),
      );
      const reference = exercise.accepted[0] ?? [];
      const expected = reference.map((position) => exercise.chunks[position] ?? '').join(' ');
      if (correct) return result('correct', 1, exercise, expected);
      const same = response.order.filter((value, i) => value === reference[i]).length;
      return result('wrong', (same / Math.max(reference.length, 1)) * 0.5, exercise, expected);
    }
    case 'match-pairs': {
      if (response.kind !== 'pairs') return mismatch(exercise, response);
      const key = (pair: readonly [string, string]) =>
        `${normaliseText(pair[0])}|${normaliseText(pair[1])}`;
      const truth = new Set(exercise.pairs.map(key));
      const right = response.pairs.filter((pair) => truth.has(key(pair))).length;
      const expected = exercise.pairs.map((pair) => `${pair[0]} = ${pair[1]}`).join('; ');
      const complete =
        right === exercise.pairs.length && response.pairs.length === exercise.pairs.length;
      return complete
        ? result('correct', 1, exercise, expected)
        : result('wrong', right / exercise.pairs.length, exercise, expected);
    }
    case 'error-spot': {
      if (response.kind !== 'spot') return mismatch(exercise, response);
      const expected = exercise.tokens[exercise.wrongIndex] ?? '';
      return response.index === exercise.wrongIndex
        ? result('correct', 1, exercise, expected)
        : result('wrong', 0, exercise, expected);
    }
    case 'error-correct': {
      if (response.kind !== 'spot') return mismatch(exercise, response);
      const expected = exercise.accepted[0] ?? '';
      if (response.index !== exercise.wrongIndex) return result('wrong', 0, exercise, expected);
      const fixed = textResult(exercise, exercise.accepted, response.text ?? '', options);
      if (fixed.status === 'wrong') return { ...fixed, score: 0.5 };
      return fixed;
    }
    case 'categorize': {
      if (response.kind !== 'placement') return mismatch(exercise, response);
      const right = exercise.items.filter(
        (item) => response.placement[item.text] === item.bucket,
      ).length;
      const expected = exercise.items.map((item) => `${item.text}: ${item.bucket}`).join('; ');
      return right === exercise.items.length
        ? result('correct', 1, exercise, expected)
        : result('wrong', right / exercise.items.length, exercise, expected);
    }
    case 'true-false': {
      if (response.kind !== 'bool') return mismatch(exercise, response);
      return response.value === exercise.answer
        ? result('correct', 1, exercise, String(exercise.answer))
        : result('wrong', 0, exercise, String(exercise.answer));
    }
    case 'minimal-pair': {
      if (response.kind !== 'choice') return mismatch(exercise, response);
      return response.index === exercise.target
        ? result('correct', 1, exercise, exercise.pair[exercise.target])
        : result('wrong', 0, exercise, exercise.pair[exercise.target]);
    }
    case 'stress-tap': {
      if (response.kind !== 'choice') return mismatch(exercise, response);
      const expected = exercise.syllables[exercise.stressIndex] ?? '';
      return response.index === exercise.stressIndex
        ? result('correct', 1, exercise, expected)
        : result('wrong', 0, exercise, expected);
    }
    case 'order-events': {
      if (response.kind !== 'order') return mismatch(exercise, response);
      const identity = exercise.events.map((_, index) => index);
      const expected = exercise.events.join(' > ');
      if (
        identity.length === response.order.length &&
        identity.every((value, i) => value === response.order[i])
      ) {
        return result('correct', 1, exercise, expected);
      }
      const lcs = longestCommonSubsequence(identity.map(String), response.order.map(String));
      return result('wrong', (lcs / identity.length) * 0.6, exercise, expected);
    }
    case 'spell-scramble': {
      if (response.kind !== 'text') return mismatch(exercise, response);
      const given = response.text.trim().toLowerCase();
      const target = exercise.word.toLowerCase();
      if (given === target) return result('correct', 1, exercise, exercise.word);
      return result('wrong', 0, exercise, exercise.word, { errorTags: ['spelling'] });
    }
    case 'speak-aloud':
    case 'shadow':
    case 'timed-talk': {
      if (response.kind !== 'self') return mismatch(exercise, response);
      const expected =
        exercise.type === 'speak-aloud'
          ? exercise.en
          : exercise.type === 'timed-talk'
            ? exercise.model
            : '';
      return selfRatedResult(exercise, response.rating, expected);
    }
    case 'free-write': {
      if (response.kind !== 'self') return mismatch(exercise, response);
      return selfRatedResult(exercise, response.rating, exercise.models[0] ?? '');
    }
  }
}

function selfRatedResult(exercise: Exercise, rating: 1 | 2 | 3 | 4, expected: string): CheckResult {
  const good = rating >= 3;
  return {
    ...result(good ? 'correct' : 'wrong', (rating - 1) / 3, exercise, expected),
    selfRated: true,
  };
}
