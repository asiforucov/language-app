import type { Exercise, IrregularVerb } from '@/data/schemas';
import { createRng, type Rng } from '@/engine/rng';
import { matchesQuery } from '@/lib/text';

export type VerbLevelFilter = 'all' | 'A2' | 'B1';

export const PRACTICE_SIZE = 10;

export interface VerbGroup {
  pattern: string;
  verbs: IrregularVerb[];
}

export interface FormGap {
  before: string;
  after: string;
  answer: string;
  accepted: string[];
  kind: 'past' | 'participle';
}

type PracticeFormat = 'gap-type' | 'gap-choice' | 'other-form';

export function speakable(verb: IrregularVerb): string {
  return `${verb.base}, ${verb.past}, ${verb.participle}`;
}

export function filterVerbs(
  verbs: readonly IrregularVerb[],
  level: VerbLevelFilter,
  query: string,
): IrregularVerb[] {
  return verbs.filter(
    (verb) =>
      (level === 'all' || verb.level === level) &&
      matchesQuery(
        query,
        verb.base,
        verb.past,
        verb.participle,
        verb.altPast ?? '',
        verb.altParticiple ?? '',
        verb.meaningAz,
      ),
  );
}

export function groupByPattern(verbs: readonly IrregularVerb[]): VerbGroup[] {
  const groups = new Map<string, IrregularVerb[]>();
  for (const verb of verbs) {
    const list = groups.get(verb.pattern);
    if (list) list.push(verb);
    else groups.set(verb.pattern, [verb]);
  }
  return [...groups].map(([pattern, list]) => ({ pattern, verbs: list }));
}

export function patternLabel(pattern: string): string {
  return pattern.split('-').join(' - ');
}

export function sampleTriple(verb: IrregularVerb): string {
  return `${verb.base} - ${verb.past} - ${verb.participle}`;
}

function formsOf(verb: IrregularVerb, kind: 'past' | 'participle'): string[] {
  const forms = kind === 'past' ? [verb.past, verb.altPast] : [verb.participle, verb.altParticiple];
  return forms
    .filter((form): form is string => form !== undefined)
    .map((form) => form.toLowerCase());
}

function coreOf(word: string): string {
  return word.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '');
}

export function formGap(verb: IrregularVerb): FormGap | null {
  const raw = verb.example.en.split(/\s+/).filter(Boolean);
  const order = raw.map((_, index) => index).sort((a, b) => Number(a === 0) - Number(b === 0));
  for (const index of order) {
    const word = raw[index] ?? '';
    const core = coreOf(word);
    const lower = core.toLowerCase();
    if (core === '') continue;
    const kind = formsOf(verb, 'past').includes(lower)
      ? 'past'
      : formsOf(verb, 'participle').includes(lower)
        ? 'participle'
        : null;
    if (kind === null) continue;
    const start = word.indexOf(core);
    const head = raw.slice(0, index).join(' ');
    const tail = raw.slice(index + 1).join(' ');
    return {
      before: `${head}${head === '' ? '' : ' '}${word.slice(0, start)}`,
      after: `${word.slice(start + core.length)}${tail === '' ? '' : ` ${tail}`}`,
      answer: lower,
      accepted: verb.base === 'be' ? [lower] : [...new Set([lower, ...formsOf(verb, kind)])],
      kind,
    };
  }
  return null;
}

export function regularised(base: string): string {
  if (/e$/.test(base)) return `${base}d`;
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ied`;
  return `${base}ed`;
}

function frameFor(verb: IrregularVerb, id: string) {
  return {
    id,
    cefr: verb.level,
    skill: 'grammar' as const,
    strand: 'language' as const,
    targets: [] as string[],
    explainAz: `${verb.base}, ${verb.past}, ${verb.participle}: ${verb.meaningAz}`,
  };
}

function hintOf(verb: IrregularVerb, kind?: FormGap['kind']): string {
  const form = kind === undefined ? '' : kind === 'past' ? ' (V2)' : ' (V3)';
  return `${verb.base}: ${verb.meaningAz}${form}`;
}

function gapType(verb: IrregularVerb, gap: FormGap, id: string): Exercise {
  return {
    ...frameFor(verb, id),
    difficulty: 3,
    errorTags: [gap.kind === 'past' ? 'tense-past' : 'tense-perfect'],
    type: 'cloze-type',
    before: gap.before,
    after: gap.after,
    accepted: gap.accepted,
    hintAz: hintOf(verb, gap.kind),
    az: verb.example.az,
  };
}

const NO_REGULAR_FORM: ReadonlySet<string> = new Set(['be', 'see', 'lie']);

function gapChoice(verb: IrregularVerb, gap: FormGap, id: string, rng: Rng): Exercise | null {
  const wrong = [
    verb.base,
    verb.past,
    verb.participle,
    ...(NO_REGULAR_FORM.has(verb.base) ? [] : [regularised(verb.base)]),
  ]
    .map((form) => form.toLowerCase())
    .filter((form) => !gap.accepted.includes(form));
  const distractors = [...new Set(wrong)];
  if (distractors.length < 2) return null;
  const options = rng.shuffle([gap.answer, ...rng.sample(distractors, 3)]);
  return {
    ...frameFor(verb, id),
    difficulty: 2,
    errorTags: [gap.kind === 'past' ? 'tense-past' : 'tense-perfect'],
    type: 'cloze-choice',
    before: gap.before,
    after: gap.after,
    options,
    answer: options.indexOf(gap.answer),
  };
}

function otherForm(verb: IrregularVerb, gap: FormGap | null, id: string): Exercise | null {
  const wantParticiple = gap === null || gap.kind === 'past';
  if (verb.past.toLowerCase() === verb.participle.toLowerCase() && gap !== null) return null;
  const accepted = wantParticiple
    ? formsOf(verb, 'participle')
    : verb.base === 'be'
      ? [verb.past.toLowerCase()]
      : formsOf(verb, 'past');
  return {
    ...frameFor(verb, id),
    difficulty: 3,
    errorTags: [wantParticiple ? 'tense-perfect' : 'tense-past'],
    type: 'cloze-type',
    before: wantParticiple ? 'I have ' : 'Yesterday she ',
    after: '.',
    accepted,
    hintAz: hintOf(verb),
  };
}

function formatsFor(gap: FormGap | null): PracticeFormat[] {
  const formats: PracticeFormat[] = ['other-form'];
  if (gap) formats.push('gap-type', 'gap-choice', 'gap-type');
  return formats;
}

export interface VerbPractice {
  exercises: Exercise[];
  verbs: IrregularVerb[];
}

export function buildVerbPractice(
  verbs: readonly IrregularVerb[],
  seed: string,
  count: number = PRACTICE_SIZE,
): VerbPractice {
  const rng = createRng(seed);
  const chosen = rng.sample(verbs, count);
  const exercises: Exercise[] = [];
  for (const verb of chosen) {
    const id = `lab-verb-${verb.id}-${seed}-${exercises.length + 1}`;
    const gap = formGap(verb);
    const fork = rng.fork(verb.id);
    const format = fork.pick(formatsFor(gap));
    let made: Exercise | null = null;
    if (format === 'gap-type' && gap) made = gapType(verb, gap, id);
    else if (format === 'gap-choice' && gap) made = gapChoice(verb, gap, id, fork);
    else made = otherForm(verb, gap, id);
    made ??= gap ? gapType(verb, gap, id) : otherForm(verb, null, id);
    if (made) exercises.push(made);
  }
  return { exercises, verbs: chosen };
}
