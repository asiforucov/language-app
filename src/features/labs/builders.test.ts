import { describe, expect, it } from 'vitest';
import { checkAnswer } from '@/engine/answer-check';
import { right } from '../../test/solve';
import { buildPractice } from './builders';
import type { LabTexts } from './lab-data';
import { SOUNDS } from './sounds';

const empty: LabTexts = {
  level: 'A1',
  sentences: [],
  words: [],
  chunks: [],
  dialogues: [],
  pool: [],
  pairSets: [],
};

describe('practice builders', () => {
  it('serve nothing for a lab or a tool they do not know', () => {
    expect(buildPractice('nowhere', 'x', null, empty, 's')).toBeNull();
    expect(buildPractice('listen', 'x', null, empty, 's')).toBeNull();
    expect(buildPractice('pronounce', 'x', null, empty, 's')).toBeNull();
    expect(buildPractice('write', 'x', null, empty, 's')).toBeNull();
  });

  it('turn the pairs of one sound into solvable minimal-pair exercises with its error tag', () => {
    const built = buildPractice('pronounce', 'pairs', 'w', empty, 'seed');
    expect(built?.exercises.length).toBeGreaterThanOrEqual(8);
    for (const exercise of built?.exercises ?? []) {
      if (exercise.type !== 'minimal-pair') throw new Error('expected a minimal pair');
      expect(exercise.errorTags).toEqual(['sound-w-v']);
      expect(['west', 'vest', 'wine', 'vine', 'wet', 'vet', 'while', 'vile']).toContain(
        exercise.pair[0],
      );
      expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    }
  });

  it('mix every sound that has pairs when no sound is chosen or the name is unknown', () => {
    for (const kind of ['all', 'unknown', null]) {
      const built = buildPractice('pronounce', 'pairs', kind, empty, 'mix');
      const pairs = new Set(
        (built?.exercises ?? []).flatMap((exercise) =>
          exercise.type === 'minimal-pair' ? [exercise.pair.join('/')] : [],
        ),
      );
      expect(pairs.size).toBeGreaterThan(4);
    }
  });

  it('draw only stress items from the bank for the stress trainer', () => {
    expect(buildPractice('pronounce', 'stress', null, empty, 's')?.exercises).toEqual([]);
  });

  it('draw sentence-building items from the bank for the writing ladder', () => {
    expect(buildPractice('write', 'sentences', null, empty, 's')?.title).toBe('labs.write.step1');
  });
});

describe('the sound library data', () => {
  it('has a guide, a slip note and a distinct id for every sound', () => {
    expect(new Set(SOUNDS.map((sound) => sound.id)).size).toBe(SOUNDS.length);
    for (const sound of SOUNDS) {
      expect(sound.tipAz.length).toBeGreaterThan(20);
      expect(sound.slipAz.length).toBeGreaterThan(10);
      expect(sound.tipAz + sound.slipAz).not.toMatch(/[\u2014\u2013]/);
      for (const [a, b] of sound.pairs) expect(a).not.toBe(b);
    }
  });
});
