import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Checkpoint, Exercise } from '@/data/schemas';
import { createRng } from '@/engine/rng';
import { interleave } from '@/engine/srs';
import { CEFR_LEVELS, type CefrLevel, type ExerciseType, type Skill } from '@/engine/taxonomy';
import { loadContent } from './lib/load';

interface SectionPlan {
  id: string;
  titleAz: string;
  skill: Skill;
  types: readonly ExerciseType[];
  count: number;
  minutes: number;
}

const PLANS: readonly SectionPlan[] = [
  {
    id: 'listening',
    titleAz: 'Dinləmə',
    skill: 'listening',
    types: ['listen-pick', 'listen-type', 'true-false', 'dictation', 'minimal-pair'],
    count: 12,
    minutes: 12,
  },
  {
    id: 'reading',
    titleAz: 'Oxu',
    skill: 'reading',
    types: ['true-false', 'mcq-meaning', 'order-events'],
    count: 8,
    minutes: 8,
  },
  {
    id: 'grammar',
    titleAz: 'Qrammatika',
    skill: 'grammar',
    types: [
      'cloze-choice',
      'cloze-type',
      'build-sentence',
      'transform',
      'error-correct',
      'error-spot',
      'translate-type',
      'reorder',
    ],
    count: 14,
    minutes: 14,
  },
  {
    id: 'vocabulary',
    titleAz: 'Söz ehtiyatı',
    skill: 'vocabulary',
    types: ['mcq-meaning', 'mcq-reverse', 'image-pick', 'translate-type', 'spell-scramble', 'cloze-choice'],
    count: 14,
    minutes: 10,
  },
];

interface Candidate {
  exercise: Exercise;
  unit: number;
}

function refOf(exercise: Exercise): string | undefined {
  return 'refId' in exercise && typeof exercise.refId === 'string' ? exercise.refId : undefined;
}

function spread(candidates: Candidate[], count: number, seed: string): Exercise[] {
  const rng = createRng(seed);
  const byUnit = new Map<number, Exercise[]>();
  for (const candidate of rng.shuffle(candidates)) {
    byUnit.set(candidate.unit, [...(byUnit.get(candidate.unit) ?? []), candidate.exercise]);
  }
  const queues = [...byUnit.entries()].sort((a, b) => a[0] - b[0]).map(([, list]) => list);
  const picked: Exercise[] = [];
  while (picked.length < count && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      const next = queue.shift();
      if (next && picked.length < count) picked.push(next);
    }
  }
  return picked;
}

function group(list: Exercise[]): Exercise[] {
  const out: Exercise[] = [];
  const placed = new Set<string>();
  list.forEach((item, index) => {
    const ref = refOf(item);
    if (ref === undefined) {
      out.push(item);
      return;
    }
    if (placed.has(ref)) return;
    placed.add(ref);
    out.push(item, ...list.slice(index + 1).filter((other) => refOf(other) === ref));
  });
  return out;
}

export function buildCheckpoint(root: string, level: CefrLevel): Checkpoint {
  const loaded = loadContent(root);
  const units = loaded.units
    .filter((entry) => entry.item.level === level)
    .sort((a, b) => a.item.order - b.item.order);
  const all: Candidate[] = units.flatMap((entry, index) =>
    entry.item.exercises.map((exercise) => ({ exercise, unit: index })),
  );
  const used = new Set<string>();
  const take = (plan: { skill: Skill; types: readonly ExerciseType[] }) =>
    all.filter(
      ({ exercise }) =>
        exercise.skill === plan.skill &&
        plan.types.includes(exercise.type) &&
        !used.has(exercise.id),
    );

  const sections = PLANS.map((plan) => {
    const chosen = spread(take(plan), plan.count, `${level}:${plan.id}`);
    for (const exercise of chosen) used.add(exercise.id);
    const ordered = group(interleave(chosen, (exercise) => exercise.type, 3));
    return {
      id: plan.id,
      titleAz: plan.titleAz,
      exerciseIds: ordered.map((exercise) => exercise.id),
      minutes: plan.minutes,
    };
  });

  const writing = spread(
    take({ skill: 'writing', types: ['free-write'] }).filter(
      ({ exercise }) => exercise.difficulty <= 3,
    ),
    1,
    `${level}:writing`,
  )[0];
  const talk = spread(take({ skill: 'speaking', types: ['timed-talk'] }), 1, `${level}:talk`)[0];
  if (talk) used.add(talk.id);
  const say = spread(take({ skill: 'speaking', types: ['speak-aloud'] }), 1, `${level}:say`)[0];
  if (!writing) throw new Error(`No free-write exercise at ${level}`);

  return {
    level,
    sections,
    writingTask: writing.id,
    speakingTasks: [talk, say].flatMap((exercise) => (exercise ? [exercise.id] : [])),
    passRule: { overall: 0.7, perSection: 0.6 },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const level = CEFR_LEVELS.find((candidate) => candidate === process.argv[2]?.toUpperCase());
  if (!level) throw new Error('Usage: tsx scripts/content/make-checkpoint.ts <A0|A1|A2|B1|B2|C1>');
  const root = join(process.cwd(), 'content');
  const checkpoint = buildCheckpoint(root, level);
  mkdirSync(join(root, 'checkpoints'), { recursive: true });
  writeFileSync(
    join(root, 'checkpoints', `${level.toLowerCase()}.json`),
    `${JSON.stringify(checkpoint, null, 2)}\n`,
  );
  const items = checkpoint.sections.reduce((sum, section) => sum + section.exerciseIds.length, 0);
  console.log(`checkpoint ${level}: ${checkpoint.sections.length} sections, ${items} exercises`);
}
