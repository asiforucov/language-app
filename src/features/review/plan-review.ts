import type { Card, Exercise, Lesson } from '@/data/schemas';
import { createRng } from '@/engine/rng';
import { makeReviewExercise, type ReviewSources } from '@/engine/review-format';
import {
  BACKLOG_FACTOR,
  newCardsForBatch,
  planCatchUp,
  retrievability,
  reviewQueue,
  type Scheduler,
} from '@/engine/srs';
import { BREATH_NOTE_ID, CATCH_UP_NOTE_ID } from './review-data';

export const ROUND_SIZE = 25;
const STATE_NEW = 0;

export interface ReviewPlanInput {
  cards: readonly Card[];
  now: Date;
  scheduler: Scheduler;
  batchSize: number;
  newBudget: number;
  limit?: number;
  warmup?: boolean;
  sources: ReviewSources;
  seed: string;
  roundSize?: number;
}

export interface ReviewPlan {
  lesson: Lesson;
  exercises: Exercise[];
  cardByExercise: Map<string, Card>;
  dueTotal: number;
  today: number;
  fresh: number;
  deferred: number;
  catchUp: boolean;
}

export function forPractice(cards: readonly Card[], now: Date): Card[] {
  return cards.map((card) =>
    card.suspended === 0 && card.fsrs.state !== STATE_NEW && new Date(card.due) > now
      ? { ...card, due: now.toISOString() }
      : card,
  );
}

export function planReview(input: ReviewPlanInput): ReviewPlan {
  const { cards, now, scheduler, batchSize, sources } = input;
  const roundSize = input.roundSize ?? ROUND_SIZE;
  const limit = input.limit ?? Number.POSITIVE_INFINITY;
  const due = reviewQueue(cards, now, scheduler, Number.POSITIVE_INFINITY);
  const warmup = input.warmup === true;
  const catchUp = !warmup && due.length > batchSize * BACKLOG_FACTOR;
  let todays: Card[];
  if (warmup) {
    todays = due
      .map((card) => ({ card, r: retrievability(card, now, scheduler) }))
      .sort((a, b) => b.r - a.r || a.card.id.localeCompare(b.card.id))
      .map((entry) => entry.card);
  } else if (catchUp) {
    const plan = planCatchUp(
      due.map((card) => ({ id: card.id, retrievability: retrievability(card, now, scheduler) })),
      batchSize,
    );
    const ids = new Set(plan.days[0] ?? []);
    todays = due.filter((card) => ids.has(card.id));
  } else {
    todays = due.slice(0, batchSize);
  }
  todays = todays.slice(0, limit);
  const newBudget = newCardsForBatch(input.newBudget, due.length, batchSize);
  const fresh = (warmup ? [] : cards)
    .filter((card) => card.suspended === 0 && card.fsrs.state === STATE_NEW)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .slice(0, Math.min(newBudget, Math.max(0, limit - todays.length)));

  const rng = createRng(input.seed);
  const exercises: Exercise[] = [];
  const cardByExercise = new Map<string, Card>();
  let reviewed = 0;
  let introduced = 0;
  for (const card of [...todays, ...fresh]) {
    const exercise = makeReviewExercise(card, sources, rng.fork(card.id));
    if (!exercise) continue;
    exercises.push(exercise);
    cardByExercise.set(exercise.id, card);
    if (card.fsrs.state === STATE_NEW) introduced += 1;
    else reviewed += 1;
  }

  const steps: Lesson['steps'] =
    catchUp && exercises.length > 0 ? [{ type: 'note', noteId: CATCH_UP_NOTE_ID }] : [];
  exercises.forEach((exercise, index) => {
    steps.push({ type: 'exercise', exerciseId: exercise.id });
    const endOfRound = (index + 1) % roundSize === 0 && index + 1 < exercises.length;
    if (endOfRound) steps.push({ type: 'note', noteId: BREATH_NOTE_ID });
  });

  return {
    lesson: {
      id: `rv-${input.seed}`,
      kind: 'words',
      titleAz: 'Təkrar',
      estimatedMinutes: Math.max(1, Math.round((exercises.length * 8) / 60)),
      steps,
    },
    exercises,
    cardByExercise,
    dueTotal: due.length,
    today: reviewed,
    fresh: introduced,
    deferred: Math.max(0, due.length - todays.length),
    catchUp,
  };
}
