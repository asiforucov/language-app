import { describe, expect, it } from 'vitest';
import {
  buildFormsIndex,
  computeCoverage,
  isKnown,
  longestSentenceWords,
  splitSentences,
  stemCandidates,
  tokenize,
  wordCount,
} from './coverage';

describe('tokenize', () => {
  it('lowercases, strips punctuation and keeps hyphenated words whole', () => {
    expect(tokenize('Hello, World! Twenty-four.')).toEqual(['hello', 'world', 'twenty-four']);
  });

  it('expands contractions into their parts', () => {
    expect(tokenize("I'm fine. What's your name? Don't go. We're here")).toEqual([
      'i',
      'am',
      'fine',
      'what',
      'is',
      'your',
      'name',
      'do',
      'not',
      'go',
      'we',
      'are',
      'here',
    ]);
    expect(tokenize("Let's go. I can't. It won't. They've left. You'll see. He'd go. I'm")).toEqual(
      [
        'let',
        'us',
        'go',
        'i',
        'can',
        'not',
        'it',
        'will',
        'not',
        'they',
        'have',
        'left',
        'you',
        'will',
        'see',
        'he',
        'would',
        'go',
        'i',
        'am',
      ],
    );
  });

  it('treats curly apostrophes like straight ones and numbers as tokens', () => {
    expect(tokenize('It’s 24 hours')).toEqual(['it', 'is', '24', 'hours']);
  });

  it('keeps unknown apostrophe forms intact', () => {
    expect(tokenize("rock'n'roll")).toEqual(["rock'n'roll"]);
  });
});

describe('stemCandidates', () => {
  it('derives plausible base forms', () => {
    expect(stemCandidates('cities')).toContain('city');
    expect(stemCandidates('boxes')).toContain('box');
    expect(stemCandidates('cats')).toContain('cat');
    expect(stemCandidates('studied')).toContain('study');
    expect(stemCandidates('worked')).toContain('work');
    expect(stemCandidates('liked')).toContain('like');
    expect(stemCandidates('stopped')).toContain('stop');
    expect(stemCandidates('running')).toContain('run');
    expect(stemCandidates('making')).toContain('make');
    expect(stemCandidates('working')).toContain('work');
    expect(stemCandidates('biggest')).toContain('big');
    expect(stemCandidates('faster')).toContain('fast');
    expect(stemCandidates('bigger')).toContain('big');
    expect(stemCandidates('nicely')).toContain('nice');
    expect(stemCandidates('well-known')).toEqual(expect.arrayContaining(['well', 'known']));
  });

  it('skips candidates that are too short or identical', () => {
    expect(stemCandidates('is')).toEqual([]);
    expect(stemCandidates('us')).toEqual([]);
  });
});

describe('coverage', () => {
  const known = new Set(['i', 'am', 'a', 'developer', 'city', 'work', 'go', 'good', 'morning']);
  const forms = buildFormsIndex([
    { lemma: 'go', forms: { past: 'went', pp: 'gone', third: 'goes' } },
    { lemma: 'child', forms: { plural: 'children' } },
    { lemma: 'noforms' },
  ]);

  it('builds an inflection to lemma index', () => {
    expect(forms.get('went')).toBe('go');
    expect(forms.get('children')).toBe('child');
  });

  it('maps the forms of a multi-word lemma to its first word', () => {
    const phrasal = buildFormsIndex([
      { lemma: 'wake up', forms: { past: 'woke up', pp: 'woken up' } },
      { lemma: 'take off', forms: { past: 'took off' } },
    ]);
    const tokens = new Set(['wake', 'up', 'take', 'off']);
    expect(phrasal.get('woke')).toBe('wake');
    expect(isKnown('woke', tokens, phrasal)).toBe(true);
    expect(isKnown('took', tokens, phrasal)).toBe(true);
    expect(isKnown('woken', new Set(['up']), phrasal)).toBe(false);
  });

  it('recognises known words, forms, stems and numbers', () => {
    expect(isKnown('developer', known)).toBe(true);
    expect(isKnown('went', known, forms)).toBe(true);
    expect(isKnown('children', known, forms)).toBe(false);
    expect(isKnown('cities', known)).toBe(true);
    expect(isKnown('working', known)).toBe(true);
    expect(isKnown('24', known)).toBe(true);
    expect(isKnown('3.5', known)).toBe(true);
    expect(isKnown('quantum', known)).toBe(false);
  });

  it('computes the ratio and lists unknown words once', () => {
    const result = computeCoverage('I am a developer in a quantum city. Quantum!', known);
    expect(result.total).toBe(9);
    expect(result.known).toBe(6);
    expect(result.ratio).toBeCloseTo(6 / 9, 5);
    expect(result.unknown).toEqual(['in', 'quantum']);
  });

  it('treats empty text as fully covered', () => {
    expect(computeCoverage('', known)).toEqual({ total: 0, known: 0, ratio: 1, unknown: [] });
  });
});

describe('sentence measures', () => {
  it('splits sentences and counts words including contractions and hyphens', () => {
    expect(splitSentences('Hi! How are you?  I’m fine.')).toEqual([
      'Hi!',
      'How are you?',
      'I’m fine.',
    ]);
    expect(wordCount("I'm twenty-four years old.")).toBe(4);
    expect(wordCount('')).toBe(0);
  });

  it('finds the longest sentence', () => {
    expect(longestSentenceWords('Go. This is a longer sentence here. Stop!')).toBe(6);
    expect(longestSentenceWords('')).toBe(0);
  });
});
