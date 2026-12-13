import { describe, expect, it } from 'vitest';
import { checkAz } from '@/engine/az-guard';
import { dictionary } from './dict/all';

describe('Azerbaijani strings follow the localisation rules', () => {
  for (const [key, value] of Object.entries(dictionary)) {
    it(key, () => {
      expect(checkAz(value.az, ['en', 'ə'])).toEqual([]);
    });
  }

  it('never uses a dash in English strings either', () => {
    const dashes = [String.fromCharCode(0x2013), String.fromCharCode(0x2014)];
    for (const [key, value] of Object.entries(dictionary)) {
      expect(
        dashes.some((dash) => value.en.includes(dash)),
        key,
      ).toBe(false);
    }
  });
});
