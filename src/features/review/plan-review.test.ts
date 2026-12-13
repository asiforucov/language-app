import { describe, expect, it } from 'vitest';
import type { Card } from '@/data/schemas';
import { createScheduler, newCard } from '@/engine/srs';
import { goldenContext } from '@/test/golden';
import { BREATH_NOTE_ID, buildReviewData, CATCH_UP_NOTE_ID } from './review-data';
import { planReview, ROUND_SIZE } from './plan-review';

const ctx = goldenContext();
const data = buildReviewData(
  [...ctx.words.values()],
  [...ctx.chunks.values()],
  [...ctx.grammar.values()],
);
const scheduler = createScheduler({ fuzz: false });
const now = new Date('2026-12-10T10:00:00Z');
const created = new Date('2026-12-01T10:00:00Z');

function dueCard(itemId: string, kind: 'word' | 'chunk', daysAgo: number): Card {
  const card = newCard(
    { itemId, itemKind: kind, cardKind: kind === 'word' ? 'recognition' : 'recall', level: 'A1' },
    created,
  );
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
      last_review: new Date(now.getTime() - (daysAgo + 3) * 86_400_000).toISOString(),
    },
  };
}

function many(count: number): Card[] {
  const words = [...ctx.words.values()];
  return Array.from({ length: count }, (_, index) => {
    const word = words[index % words.length];
    const kinds = ['recognition', 'recall', 'listening', 'spelling'] as const;
    const base = dueCard(`${word?.id}#1`, 'word', 1 + (index % 5));
    return {
      ...base,
      id: `${word?.id}#1::${kinds[Math.floor(index / words.length) % 4]}${index}`,
      cardKind: kinds[Math.floor(index / words.length) % 4] ?? 'recognition',
    };
  });
}

function plan(overrides: Partial<Parameters<typeof planReview>[0]> = {}) {
  return planReview({
    cards: many(10),
    now,
    scheduler,
    batchSize: 200,
    newBudget: 5,
    sources: data.sources,
    seed: '2026-12-10',
    ...overrides,
  });
}

describe('planning a review', () => {
  it('makes one exercise per due card, weakest first, and maps each back to its card', () => {
    const result = plan();
    expect(result.today).toBe(10);
    expect(result.exercises).toHaveLength(10);
    expect(result.lesson.steps.every((step) => step.type === 'exercise')).toBe(true);
    for (const exercise of result.exercises)
      expect(result.cardByExercise.get(exercise.id)).toBeDefined();
    expect(result.catchUp).toBe(false);
    expect(result.deferred).toBe(0);
  });

  it('respects the batch size and reports what is left for the next batch', () => {
    const result = plan({ cards: many(60), batchSize: 40 });
    expect(result.today).toBeLessThanOrEqual(40);
    expect(result.deferred).toBe(60 - result.today);
    expect(result.catchUp).toBe(false);
  });

  it('goes into catch-up above one and a half times the cap and spreads the backlog', () => {
    const result = plan({ cards: many(200), batchSize: 100 });
    expect(result.catchUp).toBe(true);
    expect(result.today).toBeLessThanOrEqual(150);
    expect(result.today).toBeGreaterThan(0);
    expect(result.deferred).toBeGreaterThan(0);
    expect(result.dueTotal).toBe(200);
  });

  it('adds new cards after the reviews, never more than the budget', () => {
    const fresh = [...ctx.words.values()]
      .slice(0, 8)
      .map((word) =>
        newCard(
          { itemId: `${word.id}#1`, itemKind: 'word', cardKind: 'listening', level: 'A1' },
          created,
        ),
      );
    const result = plan({ cards: [...many(4), ...fresh], newBudget: 3 });
    expect(result.today).toBe(4);
    expect(result.fresh).toBe(3);
    expect(result.exercises).toHaveLength(7);
  });

  it('skips suspended cards and cards whose item no longer exists', () => {
    const cards = [
      ...many(3),
      { ...dueCard('w-friend#1', 'word', 2), id: 'w-friend#1::suspended', suspended: 1 as const },
      dueCard('w-ghost#1', 'word', 2),
    ];
    const result = plan({ cards });
    expect(result.exercises).toHaveLength(3);
  });

  it('puts a breath screen between rounds but not after the last one', () => {
    const result = plan({ cards: many(60), roundSize: 20 });
    const breaks = result.lesson.steps.filter((step) => step.type === 'note');
    expect(breaks.length).toBe(Math.ceil(result.exercises.length / 20) - 1);
    expect(breaks.every((step) => step.type === 'note' && step.noteId === BREATH_NOTE_ID)).toBe(
      true,
    );
    expect(result.lesson.steps.at(-1)?.type).toBe('exercise');
    expect(ROUND_SIZE).toBeGreaterThan(10);
  });

  it('is deterministic for the same seed', () => {
    const a = plan({ cards: many(30) });
    const b = plan({ cards: many(30) });
    expect(a.exercises.map((exercise) => exercise.id)).toEqual(
      b.exercises.map((exercise) => exercise.id),
    );
    expect(JSON.stringify(a.exercises)).toBe(JSON.stringify(b.exercises));
  });

  it('returns an empty plan when nothing is due or new', () => {
    const result = plan({ cards: [] });
    expect(result.exercises).toHaveLength(0);
    expect(result.lesson.steps).toHaveLength(0);
  });

  it('caps one session at the limit without calling it catch-up', () => {
    const result = plan({ cards: many(60), limit: 15 });
    expect(result.today).toBe(15);
    expect(result.exercises).toHaveLength(15);
    expect(result.catchUp).toBe(false);
    expect(result.deferred).toBe(45);
  });

  it('leaves no room for new cards once the limit is used up by reviews', () => {
    const fresh = [...ctx.words.values()]
      .slice(0, 4)
      .map((word) =>
        newCard(
          { itemId: `${word.id}#1`, itemKind: 'word', cardKind: 'listening', level: 'A1' },
          created,
        ),
      );
    const full = plan({ cards: [...many(6), ...fresh], newBudget: 4, limit: 6 });
    expect(full.fresh).toBe(0);
    const roomy = plan({ cards: [...many(6), ...fresh], newBudget: 4, limit: 8 });
    expect(roomy.fresh).toBe(2);
  });

  it('picks the easiest due cards for a warm-up and brings no new ones', () => {
    const fresh = [...ctx.words.values()]
      .slice(0, 3)
      .map((word) =>
        newCard(
          { itemId: `${word.id}#1`, itemKind: 'word', cardKind: 'listening', level: 'A1' },
          created,
        ),
      );
    const cards = [...many(10), ...fresh];
    const hard = plan({ cards, limit: 3 });
    const easy = plan({ cards, limit: 3, warmup: true, newBudget: 5 });
    expect(easy.exercises).toHaveLength(3);
    expect(easy.fresh).toBe(0);
    expect(easy.catchUp).toBe(false);
    const rank = (result: ReturnType<typeof plan>) =>
      result.exercises.map((exercise) => result.cardByExercise.get(exercise.id)?.id ?? '');
    expect(rank(easy).some((id) => rank(hard).includes(id))).toBe(false);
  });

  it('halves the new-card budget and opens with a calm note in catch-up', () => {
    const fresh = [...ctx.words.values()]
      .slice(0, 8)
      .map((word) =>
        newCard(
          { itemId: `${word.id}#1`, itemKind: 'word', cardKind: 'listening', level: 'A1' },
          created,
        ),
      );
    const result = plan({ cards: [...many(200), ...fresh], batchSize: 100, newBudget: 6 });
    expect(result.catchUp).toBe(true);
    expect(result.fresh).toBeLessThanOrEqual(3);
    const first = result.lesson.steps[0];
    expect(first?.type === 'note' && first.noteId === CATCH_UP_NOTE_ID).toBe(true);
  });
});
