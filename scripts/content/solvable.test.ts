import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkAnswer } from '@/engine/answer-check';
import { makeRetry, type RetryPool, type SenseInfo } from '@/engine/retry-format';
import { createRng } from '@/engine/rng';
import { right, wrong } from '../../src/test/solve';
import { loadContent } from './lib/load';

const loaded = loadContent(join(process.cwd(), 'content'));
const senses = new Map<string, SenseInfo>();
for (const { item } of loaded.words) {
  for (const sense of item.senses) {
    senses.set(`${item.id}#${sense.n}`, { lemma: item.lemma, meaningAz: sense.meaningAz[0] ?? '' });
  }
}

describe('every authored exercise can be solved', () => {
  for (const { item: unit } of loaded.units) {
    describe(unit.id, () => {
      const pool: RetryPool = {
        exercises: unit.exercises,
        sense: (id) => senses.get(id),
        neighbours: (id) =>
          unit.wordIds.flatMap((wordId) =>
            [...senses.entries()].filter(([key]) => key.startsWith(`${wordId}#`) && key !== id).map(([, info]) => info),
          ),
      };

      it('accepts the stored right answer for each exercise', () => {
        const failures = unit.exercises.filter((exercise) => !checkAnswer(exercise, right(exercise)).correct);
        expect(failures.map((exercise) => exercise.id)).toEqual([]);
      });

      it('rejects an obviously wrong answer where one can be built', () => {
        const failures = unit.exercises.filter((exercise) => {
          const attempt = wrong(exercise);
          return attempt !== null && checkAnswer(exercise, attempt).status !== 'wrong';
        });
        expect(failures.map((exercise) => exercise.id)).toEqual([]);
      });

      it('accepts every alternative answer of a typed exercise', () => {
        const failures: string[] = [];
        for (const exercise of unit.exercises) {
          if (
            exercise.type === 'translate-type' ||
            exercise.type === 'cloze-type' ||
            exercise.type === 'listen-type'
          ) {
            for (const text of exercise.accepted) {
              if (!checkAnswer(exercise, { kind: 'text', text }).correct) failures.push(`${exercise.id}: ${text}`);
            }
          }
          if (exercise.type === 'build-sentence') {
            for (const tiles of exercise.accepted) {
              if (!checkAnswer(exercise, { kind: 'tiles', tiles: [...tiles] }).correct) {
                failures.push(`${exercise.id}: ${tiles.join(' ')}`);
              }
            }
          }
        }
        expect(failures).toEqual([]);
      });

      it('makes a retry in another format that can be solved too', () => {
        const failures: string[] = [];
        for (const exercise of unit.exercises) {
          const retry = makeRetry(exercise, pool, createRng(exercise.id), new Set(), 1);
          if (!checkAnswer(retry, right(retry)).correct) failures.push(`${exercise.id} -> ${retry.type}`);
        }
        expect(failures).toEqual([]);
      });
    });
  }
});
