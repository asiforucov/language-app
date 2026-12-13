import { describe, expect, it } from 'vitest';
import { minedPairs, splitSentences } from './mine-sentences';

describe('splitting sentences', () => {
  it('splits on full stops, question marks and exclamation marks', () => {
    expect(splitSentences('It is late. Are you tired? Go to bed!')).toEqual([
      'It is late.',
      'Are you tired?',
      'Go to bed!',
    ]);
  });

  it('keeps a title such as Mr. with the name that follows', () => {
    expect(splitSentences('Mr. Brown is my boss. He is nice.')).toEqual([
      'Mr. Brown is my boss.',
      'He is nice.',
    ]);
  });

  it('keeps a closing quote with its sentence and a trailing fragment', () => {
    expect(splitSentences('She says "Hello." Then she waits')).toEqual([
      'She says "Hello."',
      'Then she waits',
    ]);
  });
});

describe('pairing English and Azerbaijani sentences', () => {
  it('pairs sentence by sentence when both sides have the same count', () => {
    expect(minedPairs('I am Nana. I am tired.', 'Mən Nənəyəm. Yorğunam.')).toEqual([
      { en: 'I am Nana.', az: 'Mən Nənəyəm.' },
      { en: 'I am tired.', az: 'Yorğunam.' },
    ]);
  });

  it('offers the whole paragraph when the counts differ and it is short enough', () => {
    expect(minedPairs('I am Nana. I am tired.', 'Mən Nənəyəm və yorğunam.')).toEqual([
      { en: 'I am Nana. I am tired.', az: 'Mən Nənəyəm və yorğunam.' },
    ]);
  });

  it('drops one-word sentences and sentences that are too long to build', () => {
    expect(minedPairs('Yes. I am tired.', 'Hə. Yorğunam.')).toEqual([
      { en: 'I am tired.', az: 'Yorğunam.' },
    ]);
    const long = Array.from({ length: 30 }, () => 'word').join(' ');
    expect(minedPairs(`${long}.`, 'Uzun cümlə.')).toEqual([]);
  });
});
