import type { Exercise, PhrasalVerb } from '@/data/schemas';
import { createRng, type Rng } from '@/engine/rng';
import { matchesQuery } from '@/lib/text';

export type PhrasalTopic = PhrasalVerb['topic'];
export type TopicFilter = PhrasalTopic | 'all';

export const PRACTICE_SIZE = 10;

export interface PhrasalFilter {
  particle: string | null;
  topic: TopicFilter;
  query: string;
}

export interface ParticleCount {
  particle: string;
  count: number;
}

export interface ParticleGroup {
  particle: string;
  verbs: PhrasalVerb[];
}

export interface ParticleGap {
  before: string;
  after: string;
  answer: string;
}

export interface PhrasalPractice {
  exercises: Exercise[];
  verbs: PhrasalVerb[];
}

type PracticeFormat = 'particle' | 'meaning' | 'reverse';

export function filterPhrasal(verbs: readonly PhrasalVerb[], filter: PhrasalFilter): PhrasalVerb[] {
  return verbs.filter(
    (verb) =>
      (filter.particle === null || verb.particle === filter.particle) &&
      (filter.topic === 'all' || verb.topic === filter.topic) &&
      matchesQuery(filter.query, verb.text, verb.verb, verb.meaningAz),
  );
}

export function particleCounts(verbs: readonly PhrasalVerb[]): ParticleCount[] {
  const counts = new Map<string, number>();
  for (const verb of verbs) counts.set(verb.particle, (counts.get(verb.particle) ?? 0) + 1);
  return [...counts]
    .map(([particle, count]) => ({ particle, count }))
    .sort((a, b) => b.count - a.count || a.particle.localeCompare(b.particle));
}

export function groupByParticle(
  verbs: readonly PhrasalVerb[],
  order: readonly ParticleCount[],
): ParticleGroup[] {
  const groups = new Map<string, PhrasalVerb[]>();
  for (const verb of verbs) {
    const list = groups.get(verb.particle);
    if (list) list.push(verb);
    else groups.set(verb.particle, [verb]);
  }
  return order.flatMap(({ particle }) => {
    const list = groups.get(particle);
    return list ? [{ particle, verbs: list }] : [];
  });
}

function coreOf(word: string): string {
  return word.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '');
}

export function particleGap(verb: PhrasalVerb): ParticleGap | null {
  const raw = verb.example.en.split(/\s+/).filter(Boolean);
  const wanted = verb.particle.toLowerCase().split(/\s+/);
  const cores = raw.map((word) => coreOf(word).toLowerCase());
  for (let index = 1; index + wanted.length <= raw.length; index += 1) {
    if (!wanted.every((part, offset) => cores[index + offset] === part)) continue;
    const first = raw[index] ?? '';
    const last = raw[index + wanted.length - 1] ?? '';
    const lead = first.slice(0, first.indexOf(coreOf(first)));
    const lastCore = coreOf(last);
    const trail = last.slice(last.indexOf(lastCore) + lastCore.length);
    const tail = raw.slice(index + wanted.length).join(' ');
    return {
      before: `${raw.slice(0, index).join(' ')} ${lead}`,
      after: `${trail}${tail === '' ? '' : ` ${tail}`}`,
      answer: wanted.join(' '),
    };
  }
  return null;
}

function frameFor(verb: PhrasalVerb, id: string) {
  return {
    id,
    cefr: verb.level,
    skill: 'vocabulary' as const,
    strand: 'language' as const,
    targets: [] as string[],
    explainAz: `${verb.text}: ${verb.meaningAz}`,
  };
}

function distractors(
  verb: PhrasalVerb,
  pool: readonly PhrasalVerb[],
  pick: (other: PhrasalVerb) => string,
  rng: Rng,
): string[] {
  const right = pick(verb);
  const others = pool.filter((other) => other.id !== verb.id && pick(other) !== right);
  const near = rng.shuffle(others.filter((other) => other.particle === verb.particle));
  const far = rng.shuffle(others.filter((other) => other.particle !== verb.particle));
  return [...new Set([...near, ...far].map(pick))].slice(0, 3);
}

function particleChoice(
  verb: PhrasalVerb,
  pool: readonly PhrasalVerb[],
  id: string,
  rng: Rng,
): Exercise | null {
  const gap = particleGap(verb);
  if (!gap) return null;
  const others = [
    ...new Set(pool.map((other) => other.particle.toLowerCase()).filter((p) => p !== gap.answer)),
  ];
  if (others.length < 2) return null;
  const options = rng.shuffle([gap.answer, ...rng.sample(others, 3)]);
  return {
    ...frameFor(verb, id),
    difficulty: 2,
    errorTags: ['preposition'],
    type: 'cloze-choice',
    before: gap.before,
    after: gap.after,
    options,
    answer: options.indexOf(gap.answer),
  };
}

function meaningChoice(
  verb: PhrasalVerb,
  pool: readonly PhrasalVerb[],
  id: string,
  rng: Rng,
): Exercise | null {
  const wrong = distractors(verb, pool, (other) => other.meaningAz, rng);
  if (wrong.length < 2) return null;
  const options = rng.shuffle([verb.meaningAz, ...wrong]);
  return {
    ...frameFor(verb, id),
    difficulty: 2,
    errorTags: ['vocabulary'],
    type: 'mcq-meaning',
    stem: { en: verb.text },
    options,
    answer: options.indexOf(verb.meaningAz),
  };
}

function reverseChoice(
  verb: PhrasalVerb,
  pool: readonly PhrasalVerb[],
  id: string,
  rng: Rng,
): Exercise | null {
  const wrong = distractors(verb, pool, (other) => other.text, rng);
  if (wrong.length < 2) return null;
  const options = rng.shuffle([verb.text, ...wrong]);
  return {
    ...frameFor(verb, id),
    difficulty: 3,
    errorTags: ['vocabulary'],
    type: 'mcq-reverse',
    stem: { az: verb.meaningAz },
    options,
    answer: options.indexOf(verb.text),
  };
}

const FORMATS: readonly PracticeFormat[] = ['particle', 'meaning', 'reverse', 'particle'];

export function buildPhrasalPractice(
  verbs: readonly PhrasalVerb[],
  pool: readonly PhrasalVerb[],
  seed: string,
  count: number = PRACTICE_SIZE,
): PhrasalPractice {
  const rng = createRng(seed);
  const chosen = rng.sample(verbs, count);
  const exercises: Exercise[] = [];
  for (const verb of chosen) {
    const id = `lab-phrasal-${verb.id}-${seed}-${exercises.length + 1}`;
    const fork = rng.fork(verb.id);
    const format = fork.pick(FORMATS);
    const order: PracticeFormat[] = [format, 'meaning', 'reverse', 'particle'];
    for (const attempt of order) {
      const made =
        attempt === 'particle'
          ? particleChoice(verb, pool, id, fork)
          : attempt === 'meaning'
            ? meaningChoice(verb, pool, id, fork)
            : reverseChoice(verb, pool, id, fork);
      if (made) {
        exercises.push(made);
        break;
      }
    }
  }
  return { exercises, verbs: chosen };
}
