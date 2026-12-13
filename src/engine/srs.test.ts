import { describe, expect, it } from 'vitest';
import type { Card } from '@/data/schemas';
import {
  cardId,
  cardKindsFor,
  createItemCards,
  createScheduler,
  newCardsForBatch,
  forecastLoad,
  formatForStability,
  inferRating,
  interleave,
  isLeech,
  LEECH_LAPSES,
  newCard,
  planCatchUp,
  retrievability,
  reviewCard,
  reviewQueue,
  State,
  undoReview,
  type RatingValue,
} from './srs';

const scheduler = createScheduler({ fuzz: false });
const T0 = new Date('2026-12-01T09:00:00.000Z');
const meta = { exerciseType: 'mcq-meaning', ms: 2000, hintsUsed: 0 } as const;

function fresh(itemId = 'w-door#1', kind: Card['cardKind'] = 'recognition'): Card {
  return newCard({ itemId, itemKind: 'word', cardKind: kind, level: 'A0' }, T0);
}

function review(card: Card, rating: RatingValue, at: Date) {
  return reviewCard(card, rating, at, scheduler, meta);
}

function minutes(date: Date, count: number): Date {
  return new Date(date.getTime() + count * 60_000);
}

function days(date: Date, count: number): Date {
  return new Date(date.getTime() + count * 86_400_000);
}

describe('card creation', () => {
  it('creates a new card with a stable id and an empty memory', () => {
    const card = fresh();
    expect(card).toMatchObject({
      id: 'w-door#1::recognition',
      state: State.New,
      suspended: 0,
      leech: false,
      itemKind: 'word',
      level: 'A0',
      createdAt: T0.toISOString(),
    });
    expect(card.fsrs.reps).toBe(0);
    expect(cardId('w-door#1', 'recall')).toBe('w-door#1::recall');
  });

  it('creates the card kinds each item kind needs', () => {
    expect(cardKindsFor('word')).toEqual(['recognition', 'recall', 'listening', 'spelling']);
    expect(cardKindsFor('chunk')).toEqual(['recall', 'cloze']);
    expect(cardKindsFor('grammar')).toEqual(['transform']);
    expect(cardKindsFor('sound')).toEqual(['perception']);
    expect(cardKindsFor('sentence')).toEqual(['build', 'cloze']);
    expect(createItemCards('w-door#1', 'word', 'A0', T0).map((card) => card.id)).toEqual([
      'w-door#1::recognition',
      'w-door#1::recall',
      'w-door#1::listening',
      'w-door#1::spelling',
    ]);
    expect(
      createItemCards('w-door#1', 'word', 'A0', T0, ['recall']).map((card) => card.cardKind),
    ).toEqual(['recall']);
    expect(createItemCards('custom-1', 'custom', 'A1', T0)).toHaveLength(2);
  });
});

describe('scheduling transitions', () => {
  it('moves new to learning to review and back to relearning on a lapse', () => {
    const first = review(fresh(), 3, T0);
    expect(first.card.state).toBe(State.Learning);
    expect(new Date(first.card.due).getTime()).toBeGreaterThan(T0.getTime());
    expect(new Date(first.card.due).getTime() - T0.getTime()).toBeLessThanOrEqual(24 * 3_600_000);

    const second = review(first.card, 3, new Date(first.card.due));
    expect(second.card.state).toBe(State.Review);
    expect(second.card.fsrs.scheduled_days ?? 0).toBeGreaterThanOrEqual(1);
    expect(second.card.fsrs.reps).toBe(2);

    const lapse = review(second.card, 1, new Date(second.card.due));
    expect(lapse.card.state).toBe(State.Relearning);
    expect(lapse.card.fsrs.lapses).toBe(1);
    expect(lapse.card.fsrs.reps).toBe(3);
  });

  it('schedules longer intervals after better answers', () => {
    const base = review(review(fresh(), 3, T0).card, 3, minutes(T0, 11)).card;
    const at = new Date(base.due);
    const hard = review(base, 2, at).card.fsrs.scheduled_days ?? 0;
    const good = review(base, 3, at).card.fsrs.scheduled_days ?? 0;
    const easy = review(base, 4, at).card.fsrs.scheduled_days ?? 0;
    expect(hard).toBeLessThanOrEqual(good);
    expect(good).toBeLessThan(easy);
  });

  it('respects the desired retention setting', () => {
    const loose = createScheduler({ fuzz: false, desiredRetention: 0.8 });
    const strict = createScheduler({ fuzz: false, desiredRetention: 0.95 });
    const learned = review(review(fresh(), 3, T0).card, 3, minutes(T0, 11)).card;
    const at = new Date(learned.due);
    const withLoose = reviewCard(learned, 3, at, loose, meta).card.fsrs.scheduled_days ?? 0;
    const withStrict = reviewCard(learned, 3, at, strict, meta).card.fsrs.scheduled_days ?? 0;
    expect(withLoose).toBeGreaterThan(withStrict);
  });

  it('never schedules past the maximum interval', () => {
    const capped = createScheduler({ fuzz: false, maxIntervalDays: 30 });
    let card = fresh();
    let now = T0;
    for (let step = 0; step < 12; step += 1) {
      card = reviewCard(card, 4, now, capped, meta).card;
      now = new Date(card.due);
    }
    expect(card.fsrs.scheduled_days ?? 0).toBeLessThanOrEqual(30);
  });

  it('spreads reviews when fuzz is on without breaking determinism', () => {
    const fuzzy = createScheduler({ fuzz: true });
    const learned = reviewCard(
      reviewCard(fresh(), 3, T0, fuzzy, meta).card,
      3,
      minutes(T0, 11),
      fuzzy,
      meta,
    ).card;
    const at = days(new Date(learned.due), 0);
    const one = reviewCard(learned, 3, at, fuzzy, meta).card.due;
    const two = reviewCard(learned, 3, at, fuzzy, meta).card.due;
    expect(one).toBe(two);
  });

  it('writes a review log with the rating, timing and the scheduler snapshot', () => {
    const outcome = review(fresh(), 3, T0);
    expect(outcome.log).toMatchObject({
      cardId: 'w-door#1::recognition',
      ts: T0.toISOString(),
      rating: 3,
      exerciseType: 'mcq-meaning',
      ms: 2000,
      hintsUsed: 0,
    });
    expect(outcome.log.fsrsLog).toMatchObject({ rating: 3 });
  });
});

describe('undo', () => {
  it('restores the exact previous card and names the log to remove', () => {
    const learned = review(fresh(), 3, T0).card;
    const outcome = review(learned, 1, minutes(T0, 20));
    const undone = undoReview(outcome);
    expect(undone.card).toEqual(learned);
    expect(undone.removeLog).toEqual({ cardId: learned.id, ts: minutes(T0, 20).toISOString() });
    expect(outcome.previous).toEqual(learned);
    expect(outcome.card).not.toEqual(learned);
  });
});

describe('leeches', () => {
  function reviewState(lapses: number): Card {
    const card = fresh();
    return {
      ...card,
      state: State.Review,
      fsrs: {
        ...card.fsrs,
        state: State.Review,
        stability: 10,
        difficulty: 6,
        reps: 20,
        lapses,
        last_review: T0.toISOString(),
        due: T0.toISOString(),
      },
    };
  }

  it('flags a card on its sixth lapse once', () => {
    const fifth = review(reviewState(LEECH_LAPSES - 1), 1, days(T0, 5));
    expect(fifth.card.fsrs.lapses).toBe(LEECH_LAPSES);
    expect(fifth.becameLeech).toBe(true);
    expect(fifth.card.leech).toBe(true);
    expect(isLeech(fifth.card)).toBe(true);
    const again = review({ ...reviewState(LEECH_LAPSES), leech: true }, 1, days(T0, 6));
    expect(again.becameLeech).toBe(false);
    expect(again.card.leech).toBe(true);
  });

  it('does not flag a card below the threshold', () => {
    const early = review(reviewState(2), 1, days(T0, 5));
    expect(early.becameLeech).toBe(false);
    expect(early.card.leech).toBe(false);
    expect(isLeech(early.card)).toBe(false);
  });
});

describe('rating inference', () => {
  const base = { correct: true, ms: 4000, expectedMs: 5000 };

  it.each([
    [{ ...base, correct: false }, 1],
    [{ ...base, hintsUsed: 1 }, 2],
    [{ ...base, typo: true }, 2],
    [{ ...base, ms: 12_000 }, 2],
    [{ ...base }, 3],
    [{ ...base, ms: 2000, stabilityDays: 30 }, 4],
    [{ ...base, ms: 2000, stabilityDays: 3 }, 3],
    [{ ...base, correct: false, selfRating: 4 as RatingValue }, 4],
  ])('%j gives rating %i', (input, expected) => {
    expect(inferRating(input)).toBe(expected);
  });
});

describe('retrievability', () => {
  it('is zero for new cards and falls as time passes', () => {
    expect(retrievability(fresh(), T0, scheduler)).toBe(0);
    const learned = review(review(fresh(), 3, T0).card, 3, minutes(T0, 11)).card;
    const soon = retrievability(
      learned,
      new Date(new Date(learned.due).getTime() - 3_600_000),
      scheduler,
    );
    const late = retrievability(learned, days(new Date(learned.due), 30), scheduler);
    expect(soon).toBeGreaterThan(0.85);
    expect(late).toBeLessThan(soon);
    expect(late).toBeGreaterThan(0);
  });
});

describe('format by stability', () => {
  const at = (state: number, stability: number) =>
    ({ cardKind: 'recall', fsrs: { ...fresh().fsrs, state, stability } }) as Pick<
      Card,
      'fsrs' | 'cardKind'
    >;

  it('moves from recognition to recall to production as memory strengthens', () => {
    expect(formatForStability(at(State.New, 0))).toBe('recognition');
    expect(formatForStability(at(State.Learning, 2))).toBe('recognition');
    expect(formatForStability(at(State.Review, 3))).toBe('recognition');
    expect(formatForStability(at(State.Review, 12))).toBe('recall');
    expect(formatForStability(at(State.Review, 45))).toBe('production');
  });
});

describe('batch load', () => {
  it('halves new cards only when the backlog is over one and a half times the batch', () => {
    expect(newCardsForBatch(25, 100, 200)).toBe(25);
    expect(newCardsForBatch(25, 300, 200)).toBe(25);
    expect(newCardsForBatch(25, 301, 200)).toBe(12);
    expect(newCardsForBatch(35, 1000, 200)).toBe(17);
  });

  it('splits a backlog into at most five calm batches of no more than 1.5 times the batch size', () => {
    const due = Array.from({ length: 700 }, (_, index) => ({
      id: `c${String(index).padStart(3, '0')}`,
      retrievability: index / 1000,
    }));
    const plan = planCatchUp(due, 200);
    expect(plan.perDayLimit).toBe(300);
    expect(plan.days).toHaveLength(3);
    expect(plan.days.every((day) => day.length <= 300)).toBe(true);
    expect(plan.days.flat()).toHaveLength(700);
    expect(plan.remaining).toEqual([]);
    expect(plan.days[0]?.[0]).toBe('c000');
    expect(new Set(plan.days.flat()).size).toBe(700);
  });

  it('puts the most at-risk cards first and leaves the rest for later', () => {
    const due = Array.from({ length: 2000 }, (_, index) => ({
      id: `c${index}`,
      retrievability: 1 - index / 4000,
    }));
    const plan = planCatchUp(due, 200);
    expect(plan.days).toHaveLength(5);
    expect(plan.days.flat()).toHaveLength(1500);
    expect(plan.remaining).toHaveLength(500);
    expect(plan.days[0]?.[0]).toBe('c1999');
    expect(planCatchUp([], 200).days).toEqual([[]]);
    expect(planCatchUp([{ id: 'x', retrievability: 0.5 }], 200).days).toEqual([['x']]);
  });
});

describe('review queue', () => {
  function reviewed(id: string, kind: Card['cardKind'], daysAgo: number, stability: number): Card {
    const card = fresh(id, kind);
    const last = days(T0, -daysAgo);
    return {
      ...card,
      state: State.Review,
      due: days(last, 1).toISOString(),
      fsrs: {
        ...card.fsrs,
        state: State.Review,
        stability,
        reps: 3,
        last_review: last.toISOString(),
        due: days(last, 1).toISOString(),
      },
    };
  }

  it('orders due cards by lowest retrievability and skips new, suspended and future cards', () => {
    const urgent = reviewed('w-a#1', 'recall', 30, 2);
    const mild = reviewed('w-b#1', 'recall', 3, 2);
    const future = { ...reviewed('w-c#1', 'recall', 0, 2), due: days(T0, 2).toISOString() };
    const parked = { ...reviewed('w-d#1', 'recall', 30, 2), suspended: 1 as const };
    const queue = reviewQueue([mild, future, parked, urgent, fresh('w-e#1')], T0, scheduler, 10);
    expect(queue.map((card) => card.itemId)).toEqual(['w-a#1', 'w-b#1']);
  });

  it('respects the cap and avoids long runs of one card kind', () => {
    const cards = [
      ...Array.from({ length: 6 }, (_, index) =>
        reviewed(`w-r${index}#1`, 'recall', 20 + index, 2),
      ),
      ...Array.from({ length: 3 }, (_, index) =>
        reviewed(`w-l${index}#1`, 'listening', 5 + index, 2),
      ),
    ];
    const queue = reviewQueue(cards, T0, scheduler, 7);
    expect(queue).toHaveLength(7);
    let run = 1;
    for (let index = 1; index < queue.length; index += 1) {
      run = queue[index]?.cardKind === queue[index - 1]?.cardKind ? run + 1 : 1;
      expect(run).toBeLessThanOrEqual(3);
    }
  });

  it('interleave keeps order when nothing else is available', () => {
    expect(interleave(['a', 'a', 'a', 'a', 'a'], (item) => item)).toEqual([
      'a',
      'a',
      'a',
      'a',
      'a',
    ]);
    expect(interleave(['a', 'a', 'a', 'a', 'b'], (item) => item, 2)).toEqual([
      'a',
      'a',
      'b',
      'a',
      'a',
    ]);
    expect(interleave([], (item: string) => item)).toEqual([]);
  });
});

describe('forecast', () => {
  function due(id: string, iso: string, extra: Partial<Card> = {}): Card {
    const card = fresh(id);
    return {
      ...card,
      state: State.Review,
      due: iso,
      fsrs: { ...card.fsrs, state: State.Review, due: iso },
      ...extra,
    };
  }

  it('counts overdue cards today and the rest by local day', () => {
    const cards = [
      due('w-a#1', '2026-11-20T10:00:00.000Z'),
      due('w-b#1', '2026-12-01T20:00:00.000Z'),
      due('w-c#1', '2026-12-02T08:00:00.000Z'),
      due('w-d#1', '2026-12-03T08:00:00.000Z'),
      due('w-e#1', '2026-12-30T08:00:00.000Z'),
      due('w-f#1', '2026-12-02T08:00:00.000Z', { suspended: 1 }),
      fresh('w-g#1'),
    ];
    const result = forecastLoad(cards, T0, 'UTC', 7);
    expect(result.map((day) => day.due)).toEqual([2, 1, 1, 0, 0, 0, 0]);
    expect(result[0]?.date).toBe('2026-12-01');
    expect(result[6]?.date).toBe('2026-12-07');
  });

  it('uses the learner time zone for day boundaries', () => {
    const cards = [due('w-a#1', '2026-12-02T21:30:00.000Z')];
    const london = forecastLoad(cards, T0, 'Europe/London', 4).map((day) => day.due);
    const baku = forecastLoad(cards, T0, 'Asia/Baku', 4).map((day) => day.due);
    expect(london).toEqual([0, 1, 0, 0]);
    expect(baku).toEqual([0, 0, 1, 0]);
  });

  it('stays correct across a daylight saving change', () => {
    const now = new Date('2026-03-27T10:00:00.000Z');
    const cards = [
      due('w-a#1', '2026-03-29T23:30:00.000Z'),
      due('w-b#1', '2026-03-30T00:30:00.000Z'),
    ];
    const result = forecastLoad(cards, now, 'Europe/London', 5);
    expect(result.map((day) => day.date)).toEqual([
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
      '2026-03-31',
    ]);
    expect(result.map((day) => day.due)).toEqual([0, 0, 0, 2, 0]);
  });
});
