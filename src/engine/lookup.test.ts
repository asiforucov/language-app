import { describe, expect, it } from 'vitest';
import type { Word } from '@/data/schemas';
import { buildLookup, clean, splitTokens } from './lookup';

function word(lemma: string, forms: Word['forms'] = undefined): Word {
  return {
    id: `w-${lemma}`,
    kind: 'word',
    lemma,
    pos: 'verb',
    cefr: 'A1',
    ipa: { us: '/x/', uk: '/x/' },
    ...(forms ? { forms } : {}),
    senses: [
      {
        n: 1,
        meaningAz: ['x'],
        examples: [{ id: `eg-${lemma}-1`, en: lemma, az: 'x' }],
      },
    ],
    themes: ['daily'],
    sources: [{ source: 'AUTHORED' }],
  };
}

const lookup = buildLookup([
  word('go', { third: 'goes', past: 'went', ing: 'going' }),
  word('study', { third: 'studies', past: 'studied' }),
  word('room', { plural: 'rooms' }),
  word('play'),
  word('be'),
  word('have'),
  word('big', { comp: 'bigger', sup: 'biggest' }),
  word('living room', { plural: 'living rooms' }),
]);

describe('looking up a tapped word', () => {
  it('finds the lemma and the declared forms exactly', () => {
    expect(lookup('went')?.word.lemma).toBe('go');
    expect(lookup('Goes,')?.word.lemma).toBe('go');
    expect(lookup('studies')?.word.lemma).toBe('study');
    expect(lookup('rooms')?.exact).toBe(true);
  });

  it('strips regular endings when a form is not declared', () => {
    expect(lookup('played')?.word.lemma).toBe('play');
    expect(lookup('playing')?.word.lemma).toBe('play');
    expect(lookup('plays')?.word.lemma).toBe('play');
    expect(lookup('played')?.exact).toBe(false);
  });

  it('maps the usual irregular verbs to their lemma and ignores punctuation and case', () => {
    expect(lookup('Was')?.word.lemma).toBe('be');
    expect(lookup('has')?.word.lemma).toBe('have');
    expect(lookup('"Hello,"')).toBeNull();
    expect(lookup('...')).toBeNull();
  });

  it('handles comparatives and a doubled final letter', () => {
    expect(lookup('bigger')?.word.lemma).toBe('big');
    expect(lookup('biggest')?.word.lemma).toBe('big');
  });

  it('does not invent a word and does not break multi word entries', () => {
    expect(lookup('zebra')).toBeNull();
    expect(lookup('room')?.word.lemma).toBe('room');
  });
});

describe('splitting text into tappable words', () => {
  it('keeps punctuation and apostrophes apart from the words', () => {
    expect(splitTokens("I'm from Baku, Leyla's friend.")).toEqual([
      { text: "I'm", word: true },
      { text: ' ', word: false },
      { text: 'from', word: true },
      { text: ' ', word: false },
      { text: 'Baku', word: true },
      { text: ', ', word: false },
      { text: "Leyla's", word: true },
      { text: ' ', word: false },
      { text: 'friend', word: true },
      { text: '.', word: false },
    ]);
  });

  it('cleans curly quotes', () => {
    expect(clean('“Don’t”')).toBe("don't");
  });
});
