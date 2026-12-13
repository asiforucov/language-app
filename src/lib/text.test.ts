import { describe, expect, it } from 'vitest';
import { foldAz, lowerAz, matchesQuery, upperAz } from './text';

describe('text helpers for Azerbaijani', () => {
  it('lowercases and uppercases the dotted and dotless i correctly', () => {
    expect(lowerAz('İSTANBUL IŞIQ')).toBe('istanbul ışıq');
    expect(upperAz('iş ışıq')).toBe('İŞ IŞIQ');
  });

  it('folds Azerbaijani letters to their latin base', () => {
    expect(foldAz('Sözlər')).toBe('sozler');
    expect(foldAz('Şəkil ğ ç ı')).toBe('sekil g c i');
  });

  it('matches queries on folded text and ignores order', () => {
    expect(matchesQuery('sozler', 'Sözlər')).toBe(true);
    expect(matchesQuery('yol xeri', 'Yol xəritəsi')).toBe(true);
    expect(matchesQuery('xeriteyol', 'Yol xəritəsi')).toBe(false);
    expect(matchesQuery('', 'Nə olursa')).toBe(true);
    expect(matchesQuery('review', 'Təkrar', 'Review')).toBe(true);
  });
});
