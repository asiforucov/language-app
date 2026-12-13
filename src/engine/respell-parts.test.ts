import { describe, expect, it } from 'vitest';
import { splitRespell, stressedSyllableEnd } from './respell-parts';

function stressedText(value: string): string {
  return splitRespell(value)
    .filter((part) => part.stressed)
    .map((part) => part.text)
    .join('');
}

describe('stressed syllable detection', () => {
  it.each([
    ['ˈtiiçır', 'tii'],
    ['kımˈpyuutır', 'pyuu'],
    ['diˈvelıpır', 've'],
    ['ˈləŋqwic', 'ləŋ'],
    ['ˈkantri', 'kan'],
    ['ˈmoorniŋ', 'moor'],
    ['houˈtel', 'tel'],
    ['məqıˈziin', 'ziin'],
    ['ˈsiti', 'si'],
    ['ˈstuudınt', 'stuu'],
  ])('%s has the stressed syllable %s', (value, expected) => {
    expect(stressedText(value)).toBe(expected);
  });

  it('keeps a trailing glide in the nucleus', () => {
    expect(stressedSyllableEnd('dey', 0)).toBe(3);
    expect(stressedSyllableEnd('ˈəbey', 1)).toBeGreaterThan(1);
  });

  it('handles a stress mark with no vowel after it', () => {
    expect(stressedSyllableEnd('ˈst', 1)).toBe(3);
  });
});

describe('splitRespell', () => {
  it('returns plain text when there is no stress mark', () => {
    expect(splitRespell('buk')).toEqual([{ text: 'buk', stressed: false, special: false }]);
  });

  it('removes the stress mark and splits stressed and plain parts', () => {
    expect(splitRespell('ˈtiiçır')).toEqual([
      { text: 'tii', stressed: true, special: false },
      { text: 'çır', stressed: false, special: false },
    ]);
  });

  it('marks theta, eth, w and ng as special sounds', () => {
    const parts = splitRespell('θiŋk');
    expect(parts.filter((part) => part.special).map((part) => part.text)).toEqual(['θ', 'ŋ']);
    expect(splitRespell('ˈwelkım')[0]).toEqual({ text: 'w', stressed: true, special: true });
    expect(splitRespell('ðis').map((part) => part.text)).toEqual(['ð', 'is']);
  });

  it('returns nothing for an empty string', () => {
    expect(splitRespell('')).toEqual([]);
  });
});
