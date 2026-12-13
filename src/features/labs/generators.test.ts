import { describe, expect, it } from 'vitest';
import type { MinimalPairSet } from '@/data/schemas';
import { checkAnswer } from '@/engine/answer-check';
import { right } from '../../test/solve';
import type { LabText, LabTexts } from './lab-data';
import {
  dictationSet,
  minimalPairSet,
  NUMBER_KINDS,
  numbersSet,
  paragraphsOf,
  poolSet,
  speakNumber,
  speakOrdinal,
  speakYear,
} from './generators';

function text(id: string, group: string, en: string): LabText {
  return { id, group, unitId: 'u-a1-01', level: 'A1', en, az: `${en} (az)` };
}

const texts: LabTexts = {
  level: 'A1',
  sentences: [
    text('l1', 'd1', 'I work in Baku'),
    text('l2', 'd1', 'She lives in London'),
    text('l3', 'd1', 'We are good friends'),
    text('l4', 'd2', 'Nice to meet you'),
    text('l5', 'd2', 'Where are you from'),
  ],
  chunks: [],
  dialogues: [],
  words: [
    { lemma: 'colleague', az: 'iş yoldaşı', level: 'A1' },
    { lemma: 'city', az: 'şəhər', level: 'A1' },
  ],
  pool: [],
  pairSets: [],
};

describe('number words', () => {
  it('speaks cardinals, years and ordinals the way a native speaker says them', () => {
    expect(speakNumber(14)).toBe('fourteen');
    expect(speakNumber(45)).toBe('forty-five');
    expect(speakNumber(105)).toBe('one hundred five');
    expect(speakNumber(2300)).toBe('two thousand three hundred');
    expect(speakYear(1999)).toBe('nineteen ninety-nine');
    expect(speakYear(1905)).toBe('nineteen oh five');
    expect(speakYear(2005)).toBe('two thousand five');
    expect(speakYear(2024)).toBe('twenty twenty-four');
    expect(speakYear(1900)).toBe('nineteen hundred');
    expect(speakOrdinal(3)).toBe('third');
    expect(speakOrdinal(20)).toBe('twentieth');
    expect(speakOrdinal(22)).toBe('twenty-second');
  });
});

describe('dictation sets', () => {
  it('draws distinct sentences, words and paragraphs and is repeatable per seed', () => {
    const sentences = dictationSet(texts, 'sentence', 3, 's1');
    expect(
      new Set(sentences.map((exercise) => exercise.type === 'dictation' && exercise.text)).size,
    ).toBe(3);
    expect(dictationSet(texts, 'sentence', 3, 's1')).toEqual(sentences);
    expect(dictationSet(texts, 'word', 5, 's1')).toHaveLength(2);
    const paragraph = dictationSet(texts, 'paragraph', 1, 'p');
    expect(
      paragraph[0]?.type === 'dictation' && paragraph[0].text.split(' ').length,
    ).toBeGreaterThan(6);
  });

  it('joins only neighbours from the same dialogue into a paragraph', () => {
    const joined = paragraphsOf(texts.sentences);
    expect(joined.map((entry) => entry.en)).toEqual([
      'I work in Baku She lives in London We are good friends',
    ]);
    expect(paragraphsOf(texts.sentences.slice(3)).map((entry) => entry.en)).toEqual([
      'Nice to meet you Where are you from',
    ]);
  });

  it('gives each exercise the Azerbaijani translation as its explanation and can be solved', () => {
    for (const exercise of dictationSet(texts, 'sentence', 5, 'x')) {
      expect(exercise.explainAz.endsWith('(az)')).toBe(true);
      expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    }
  });
});

describe('number trainers', () => {
  it.each(NUMBER_KINDS)('make %s items that can be solved and never repeat', (kind) => {
    const items = numbersSet(kind, 6, `seed-${kind}`);
    expect(items.length).toBeGreaterThanOrEqual(5);
    expect(new Set(items.map((exercise) => exercise.explainAz)).size).toBe(items.length);
    for (const exercise of items) {
      if (exercise.type !== 'listen-type') throw new Error('expected listen-type');
      expect(exercise.audioText).not.toMatch(/\d/);
      expect(
        checkAnswer(exercise, { kind: 'text', text: exercise.accepted[0] ?? '' }).correct,
      ).toBe(true);
    }
  });

  it('say a price in words and accept the dollar sign or none', () => {
    const [item] = numbersSet('price', 1, 'price-1');
    if (item?.type !== 'listen-type') throw new Error('expected listen-type');
    expect(item.audioText).toMatch(/dollars/);
    const plain = item.accepted.find((entry) => !entry.startsWith('$'));
    expect(item.accepted).toContain(`$${plain ?? ''}`);
  });

  it('spell a name letter by letter and an email with at and dot', () => {
    const [name] = numbersSet('spelling', 1, 'n');
    const [mail] = numbersSet('email', 1, 'e');
    if (name?.type !== 'listen-type' || mail?.type !== 'listen-type') throw new Error('type');
    expect(name.audioText).toMatch(/^([A-Z] )+[A-Z]$/);
    expect(mail.audioText).toMatch(/ at .* dot (com|net|org)$/);
  });
});

describe('minimal pairs and pool sets', () => {
  const set: MinimalPairSet = {
    id: 'mp-test',
    contrast: '/æ/ vs /ʌ/',
    tag: 'sound-vowel-length',
    cefr: 'A0',
    tipAz: 'İpucu.',
    pairs: Array.from({ length: 10 }, (_, index) => ({
      a: `cat${index}`,
      b: `cut${index}`,
      ipaA: '/kæt/',
      ipaB: '/kʌt/',
    })),
  };

  it('turns pairs into solvable minimal-pair exercises that carry the error tag', () => {
    const items = minimalPairSet([set], 4, 'm');
    expect(items).toHaveLength(4);
    for (const exercise of items) {
      expect(exercise.errorTags).toEqual(['sound-vowel-length']);
      expect(checkAnswer(exercise, right(exercise)).correct).toBe(true);
    }
  });

  it('draws only the wanted exercise types from a pool', () => {
    const items = minimalPairSet([set], 4, 'm');
    expect(poolSet(items, ['stress-tap'], 3, 'q')).toEqual([]);
    expect(poolSet(items, ['minimal-pair'], 3, 'q')).toHaveLength(3);
  });
});
