import type { Exercise } from '@/data/schemas';
import type { CheckResult, Response } from '@/engine/answer-check';
import type { Outcome } from '@/engine/lesson-session';
import { describeResponse } from './exercise-meta';

export function outcomeOf(
  exercise: Exercise,
  response: Response,
  result: CheckResult,
  ms: number,
): Outcome {
  return {
    exerciseId: exercise.id,
    type: exercise.type,
    correct: result.correct,
    almost: result.status === 'almost',
    skipped: false,
    score: result.score,
    selfRated: result.selfRated === true,
    hints: 0,
    peeks: 0,
    ms,
    tags: result.errorTags,
    given: describeResponse(exercise, response),
  };
}
