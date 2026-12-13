import { describe, expect, it } from 'vitest';
import { dictionary } from './dict/all';
import { glossary } from './glossary';

const entries = Object.entries(dictionary);
const placeholders = (text: string) => [...text.matchAll(/\{([a-zA-Z0-9_.]+)\}/g)].map((m) => m[1]);

describe('dictionary', () => {
  it('has both languages and a tier for every key', () => {
    for (const [key, value] of entries) {
      expect(value.az.trim(), key).not.toBe('');
      expect(value.en.trim(), key).not.toBe('');
      expect(['nav', 'instruction', 'explanation', 'system'], key).toContain(value.tier);
    }
  });

  it('uses the same placeholders in both languages', () => {
    for (const [key, value] of entries) {
      expect(placeholders(value.az).sort(), key).toEqual(placeholders(value.en).sort());
    }
  });

  it('matches the glossary for every action label', () => {
    for (const term of glossary) {
      const key = Object.keys(dictionary).find(
        (candidate) =>
          candidate === `action.${term.id}` ||
          candidate === `status.${term.id}` ||
          candidate === `nav.${term.id}`,
      ) as keyof typeof dictionary | undefined;
      if (!key) continue;
      expect(dictionary[key].az, term.id).toBe(term.az);
      expect(dictionary[key].en, term.id).toBe(term.en);
    }
  });

  it('keeps phone tab labels short enough for five tabs', () => {
    for (const key of [
      'nav.today',
      'nav.mapShort',
      'nav.review',
      'nav.explore',
      'nav.me',
    ] as const) {
      expect(dictionary[key].az.length, key).toBeLessThanOrEqual(11);
      expect(dictionary[key].en.length, key).toBeLessThanOrEqual(11);
    }
  });
});
