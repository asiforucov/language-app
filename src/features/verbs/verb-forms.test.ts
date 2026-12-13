import { describe, expect, it } from 'vitest';
import { exerciseSchema } from '@/data/schemas';
import { checkAnswer } from '@/engine/answer-check';
import { VERBS } from '../../test/lexicon-fixtures';
import { right } from '../../test/solve';
import {
  buildVerbPractice,
  filterVerbs,
  formGap,
  groupByPattern,
  patternLabel,
  regularised,
  speakable,
} from './verb-forms';

function verb(id: string) {
  const found = VERBS.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

describe('irregular verb forms', () => {
  it('speaks the three forms in a row', () => {
    expect(speakable(verb('iv-sing'))).toBe('sing, sang, sung');
  });

  it('turns a past form in the example into a gap with the words around it', () => {
    expect(formGap(verb('iv-sing'))).toEqual({
      before: 'She ',
      after: ' at the party.',
      answer: 'sang',
      accepted: ['sang'],
      kind: 'past',
    });
  });

  it('finds a participle after have and accepts both British and American spellings', () => {
    const gap = formGap(verb('iv-learn'));
    expect(gap?.answer).toBe('learnt');
    expect(gap?.accepted.sort()).toEqual(['learned', 'learnt']);
    expect(formGap(verb('iv-drink'))).toMatchObject({ answer: 'drunk', kind: 'participle' });
  });

  it('handles a verb whose past form looks like the base form', () => {
    expect(formGap(verb('iv-cut'))).toMatchObject({ before: 'He ', answer: 'cut' });
  });

  it('returns no gap when the example never uses an irregular form', () => {
    expect(
      formGap({ ...verb('iv-sing'), example: { en: 'Please sing now.', az: 'İndi oxu.' } }),
    ).toBeNull();
  });

  it('adds the regular ending a learner would wrongly use', () => {
    expect(regularised('sing')).toBe('singed');
    expect(regularised('bake')).toBe('baked');
    expect(regularised('try')).toBe('tried');
    expect(regularised('play')).toBe('played');
  });

  it('groups verbs by pattern in the order they first appear', () => {
    const groups = groupByPattern(VERBS);
    expect(groups.map((group) => group.pattern)).toEqual(['i-a-u', 'same', 'ed-t', 'be-have']);
    expect(groups[0]?.verbs.map((entry) => entry.base)).toEqual(['sing', 'drink']);
    expect(patternLabel('i-a-u')).toBe('i - a - u');
  });

  it('filters by level and by any form or the Azerbaijani meaning', () => {
    expect(filterVerbs(VERBS, 'B1', '').map((entry) => entry.base)).toEqual(['learn', 'burn']);
    expect(filterVerbs(VERBS, 'all', 'sung').map((entry) => entry.base)).toEqual(['sing']);
    expect(filterVerbs(VERBS, 'all', 'icmek').map((entry) => entry.base)).toEqual(['drink']);
    expect(filterVerbs(VERBS, 'all', 'burnt').map((entry) => entry.base)).toEqual(['burn']);
    expect(filterVerbs(VERBS, 'A2', 'burnt')).toEqual([]);
  });
});

describe('the irregular verb practice', () => {
  it('builds valid exercises that the right answer solves', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const practice = buildVerbPractice(VERBS, seed, 8);
      expect(practice.exercises.length).toBe(8);
      expect(practice.verbs.length).toBe(8);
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

  it('is repeatable for one seed and varies between seeds', () => {
    const first = buildVerbPractice(VERBS, 'same-seed', 5);
    const again = buildVerbPractice(VERBS, 'same-seed', 5);
    expect(again).toEqual(first);
    const ids = new Set(
      ['x1', 'x2', 'x3', 'x4', 'x5'].map((seed) =>
        buildVerbPractice(VERBS, seed, 5)
          .verbs.map((entry) => entry.id)
          .join(','),
      ),
    );
    expect(ids.size).toBeGreaterThan(1);
  });

  it('accepts only the person form that fits the sentence for be', () => {
    expect(formGap(verb('iv-be'))).toMatchObject({ answer: 'were', accepted: ['were'] });
    const only = [verb('iv-be')];
    for (let index = 0; index < 20; index += 1) {
      const [exercise] = buildVerbPractice(only, `be-${index}`, 1).exercises;
      if (exercise?.type === 'cloze-type' && exercise.before === 'Yesterday she ') {
        expect(exercise.accepted).toEqual(['was']);
      }
      if (exercise?.type === 'cloze-choice') {
        expect(exercise.options[exercise.answer]).toBe('were');
        expect(exercise.options).not.toContain('bed');
      }
    }
  });

  it('asks for a typed answer when both spellings would be right in a choice', () => {
    const only = [verb('iv-learn')];
    for (let index = 0; index < 20; index += 1) {
      const [exercise] = buildVerbPractice(only, `learn-${index}`, 1).exercises;
      expect(exercise?.type).not.toBe('cloze-choice');
    }
  });

  it('tags the mistakes so the notebook can group them', () => {
    const { exercises } = buildVerbPractice(VERBS, 'tags', 8);
    for (const exercise of exercises) {
      expect(exercise.errorTags?.[0]).toMatch(/^tense-(past|perfect)$/);
      expect(exercise.targets).toEqual([]);
    }
  });

  it('returns nothing for an empty list', () => {
    expect(buildVerbPractice([], 'empty')).toEqual({ exercises: [], verbs: [] });
  });
});
