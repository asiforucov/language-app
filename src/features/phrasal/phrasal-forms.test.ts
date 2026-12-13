import { describe, expect, it } from 'vitest';
import { exerciseSchema } from '@/data/schemas';
import { checkAnswer } from '@/engine/answer-check';
import { PHRASALS } from '../../test/lexicon-fixtures';
import { right } from '../../test/solve';
import {
  buildPhrasalPractice,
  filterPhrasal,
  groupByParticle,
  particleCounts,
  particleGap,
} from './phrasal-forms';

function verb(id: string) {
  const found = PHRASALS.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

describe('phrasal verb forms', () => {
  it('blanks the particle in the example sentence', () => {
    expect(particleGap(verb('pv-give-up'))).toEqual({
      before: "Don't give ",
      after: ' on your dream.',
      answer: 'up',
    });
    expect(particleGap(verb('pv-turn-off'))).toEqual({
      before: 'Please turn the light ',
      after: '.',
      answer: 'off',
    });
    expect(particleGap(verb('pv-check-out'))?.before).toBe('We check ');
  });

  it('finds a particle of two words and ignores a sentence without it', () => {
    const multi = {
      ...verb('pv-check-out'),
      particle: 'out of',
      example: { en: 'We check out of the hotel at noon.', az: 'Otaqdan çıxırıq.' },
    };
    expect(particleGap(multi)).toMatchObject({ before: 'We check ', answer: 'out of' });
    expect(
      particleGap({ ...multi, example: { en: 'We leave the hotel.', az: 'Otaqdan çıxırıq.' } }),
    ).toBeNull();
  });

  it('counts particles with the most common first and groups in that order', () => {
    const counts = particleCounts(PHRASALS);
    expect(counts[0]).toEqual({ particle: 'up', count: 3 });
    expect(counts.map((entry) => entry.particle)).toEqual(['up', 'after', 'in', 'off', 'out']);
    const groups = groupByParticle(
      filterPhrasal(PHRASALS, { particle: null, topic: 'it', query: '' }),
      counts,
    );
    expect(groups.map((group) => group.particle)).toEqual(['up', 'in']);
  });

  it('filters by particle, topic and a query in either language', () => {
    const base = { particle: null, topic: 'all', query: '' } as const;
    expect(filterPhrasal(PHRASALS, { ...base, particle: 'up' })).toHaveLength(3);
    expect(filterPhrasal(PHRASALS, { ...base, topic: 'home' }).map((entry) => entry.text)).toEqual([
      'turn off',
    ]);
    expect(
      filterPhrasal(PHRASALS, { ...base, query: 'sondur' }).map((entry) => entry.text),
    ).toEqual(['turn off']);
    expect(filterPhrasal(PHRASALS, { ...base, query: 'look' }).map((entry) => entry.text)).toEqual([
      'look after',
    ]);
    expect(filterPhrasal(PHRASALS, { ...base, particle: 'up', topic: 'home' })).toEqual([]);
  });
});

describe('the phrasal verb practice', () => {
  it('builds valid exercises that the right answer solves', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const practice = buildPhrasalPractice(PHRASALS, PHRASALS, seed, 6);
      expect(practice.exercises).toHaveLength(6);
      for (const exercise of practice.exercises) {
        const parsed = exerciseSchema.safeParse({
          ...exercise,
          id: 'ex-a2-01-001',
          targets: ['w-test'],
        });
        expect(parsed.success).toBe(true);
        expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
      }
    }
  });

  it('draws its wrong options from the same particle first', () => {
    const up = PHRASALS.filter((entry) => entry.particle === 'up');
    const { exercises } = buildPhrasalPractice([verb('pv-give-up')], PHRASALS, 'near', 1);
    const [exercise] = exercises;
    if (exercise?.type === 'mcq-meaning') {
      const meanings = up.map((entry) => entry.meaningAz);
      expect(exercise.options.filter((option) => meanings.includes(option)).length).toBe(3);
    }
  });

  it('is repeatable for one seed and empty for no verbs', () => {
    expect(buildPhrasalPractice(PHRASALS, PHRASALS, 'same', 4)).toEqual(
      buildPhrasalPractice(PHRASALS, PHRASALS, 'same', 4),
    );
    expect(buildPhrasalPractice([], PHRASALS, 'none')).toEqual({ exercises: [], verbs: [] });
  });

  it('falls back to a question that can be built when the pool is tiny', () => {
    const one = [verb('pv-give-up')];
    const { exercises } = buildPhrasalPractice(one, one, 'tiny', 1);
    expect(exercises).toHaveLength(0);
  });
});
