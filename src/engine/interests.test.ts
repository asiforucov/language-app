import { describe, expect, it } from 'vitest';
import { NO_THEMES, PREFERRED_MIN, preferFitting, preferredThemes, themeFit } from './interests';

describe('preferred themes', () => {
  it('are the interests plus the themes the goals imply', () => {
    expect([...preferredThemes(['work', 'fun'], ['music'])].sort()).toEqual([
      'business',
      'film',
      'games',
      'money',
      'music',
    ]);
  });

  it('ignore goals that imply no theme and an empty profile', () => {
    expect(preferredThemes(['speaking', 'unknown'], ['it'])).toEqual(new Set(['it']));
    expect(preferredThemes([], []).size).toBe(0);
  });
});

describe('theme fit', () => {
  const preferred = new Set(['music', 'it']);

  it('counts the themes an item shares with the learner', () => {
    expect(themeFit(['music', 'it', 'daily'], preferred)).toBe(2);
    expect(themeFit(['daily'], preferred)).toBe(0);
    expect(themeFit([], preferred)).toBe(0);
    expect(themeFit(['music'], NO_THEMES)).toBe(0);
  });
});

describe('preferring fitting items', () => {
  const preferred = new Set(['music']);
  const items = Array.from({ length: 10 }, (_, index) => ({
    id: index,
    themes: index < PREFERRED_MIN ? ['music'] : ['daily'],
  }));
  const themesOf = (item: { themes: string[] }) => item.themes;

  it('narrows to the fitting items when there are several', () => {
    const pool = preferFitting(items, themesOf, preferred);
    expect(pool).toHaveLength(PREFERRED_MIN);
    expect(pool.every((item) => item.themes.includes('music'))).toBe(true);
  });

  it('keeps every item when too few fit, when none fit or when there is no preference', () => {
    expect(preferFitting(items.slice(PREFERRED_MIN - 1), themesOf, preferred)).toHaveLength(
      items.length - PREFERRED_MIN + 1,
    );
    expect(preferFitting(items, themesOf, new Set(['nature']))).toBe(items);
    expect(preferFitting(items, themesOf, NO_THEMES)).toBe(items);
  });

  it('takes a smaller minimum for a short list', () => {
    const few = [{ themes: ['music'] }, { themes: ['music'] }, { themes: ['daily'] }];
    expect(preferFitting(few, themesOf, preferred)).toHaveLength(3);
    expect(preferFitting(few, themesOf, preferred, 2)).toHaveLength(2);
  });
});
