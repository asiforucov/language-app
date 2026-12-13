import type { Outcome, SessionState } from './lesson-session';
import type { RatingValue } from './srs';

export function aggregateRating(outcomes: readonly Outcome[]): RatingValue | null {
  const first = outcomes[0];
  if (!first) return null;
  const selfRated = outcomes.find((outcome) => outcome.selfRated);
  if (selfRated) return (Math.round(selfRated.score * 3) + 1) as RatingValue;
  if (outcomes.every((outcome) => !outcome.correct)) return 1;
  const clean = outcomes.every(
    (outcome) => outcome.correct && !outcome.almost && outcome.hints === 0,
  );
  return clean ? 3 : 2;
}

export function ratingsByTarget(state: SessionState): Map<string, RatingValue> {
  const grouped = new Map<string, Outcome[]>();
  for (const entry of state.history) {
    const exercise = state.items.find((item) => item.key === entry.key)?.exercise;
    for (const target of exercise?.targets ?? []) {
      grouped.set(target, [...(grouped.get(target) ?? []), entry.outcome]);
    }
  }
  const ratings = new Map<string, RatingValue>();
  for (const [target, outcomes] of grouped) {
    const rating = aggregateRating(outcomes);
    if (rating !== null) ratings.set(target, rating);
  }
  return ratings;
}
