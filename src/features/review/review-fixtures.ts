import type { Card, Exercise } from '@/data/schemas';
import { createScheduler, newCard } from '@/engine/srs';
import { goldenContext } from '@/test/golden';
import { planReview } from './plan-review';
import { buildReviewData } from './review-data';
import { metaFromPlan } from './review-session';

export const golden = goldenContext();
export const reviewData = buildReviewData(
  [...golden.words.values()],
  [...golden.chunks.values()],
  [...golden.grammar.values()],
);
export const testScheduler = createScheduler({ fuzz: false });

export function dueWordCard(itemId: string, now: Date, daysAgo: number): Card {
  const created = new Date(now.getTime() - 20 * 86_400_000);
  const card = newCard({ itemId, itemKind: 'word', cardKind: 'recognition', level: 'A1' }, created);
  const due = new Date(now.getTime() - daysAgo * 86_400_000).toISOString();
  return {
    ...card,
    due,
    state: 2,
    fsrs: {
      ...card.fsrs,
      due,
      state: 2,
      stability: 4,
      difficulty: 5,
      reps: 3,
      lapses: 0,
      last_review: created.toISOString(),
    },
  };
}

export function seedPlan(now: Date, count: number) {
  const words = [...golden.words.values()].slice(0, count);
  const cards = words.map((word, index) => dueWordCard(`${word.id}#1`, now, 2 + index));
  const plan = planReview({
    cards,
    now,
    scheduler: testScheduler,
    batchSize: 200,
    newBudget: 0,
    sources: reviewData.sources,
    seed: 'test',
  });
  return { cards, plan, meta: metaFromPlan(plan) };
}

export function choiceKey(exercise: Exercise, right: boolean): string {
  if (!('answer' in exercise) || typeof exercise.answer !== 'number' || !('options' in exercise)) {
    throw new Error(`Not a choice exercise: ${exercise.type}`);
  }
  const count = exercise.options.length;
  return String((right ? exercise.answer : (exercise.answer + 1) % count) + 1);
}
