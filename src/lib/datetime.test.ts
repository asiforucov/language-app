import { describe, expect, it } from 'vitest';
import {
  formatDateAz,
  formatDateNumeric,
  monthNameAz,
  weekdayAz,
  weekdayNameAz,
  weekdayShortAz,
} from './datetime';

describe('datetime', () => {
  it('formats numeric and Azerbaijani dates without Intl', () => {
    expect(formatDateNumeric('2026-11-30')).toBe('30.11.2026');
    expect(formatDateNumeric('2026-02-05T10:00:00Z')).toBe('05.02.2026');
    expect(formatDateAz('2026-11-30')).toBe('30 noyabr 2026');
    expect(formatDateAz('2026-01-01')).toBe('1 yanvar 2026');
  });

  it('names every month', () => {
    expect(monthNameAz(1)).toBe('yanvar');
    expect(monthNameAz(12)).toBe('dekabr');
  });

  it('names the weekday of a date without Intl', () => {
    expect(weekdayShortAz('2026-11-30')).toBe('B.e.');
    expect(weekdayShortAz('2026-12-01')).toBe('Ç.a.');
    expect(weekdayShortAz('2026-12-02')).toBe('Çər.');
    expect(weekdayShortAz('2026-12-03')).toBe('C.a.');
    expect(weekdayShortAz('2026-12-04')).toBe('Cüm.');
    expect(weekdayShortAz('2026-12-05')).toBe('Şən.');
    expect(weekdayShortAz('2026-12-06')).toBe('Baz.');
    expect(weekdayAz('2026-12-01')).toBe('Çərşənbə axşamı');
    expect(weekdayAz('2026-12-06')).toBe('Bazar');
    expect(weekdayNameAz(0)).toBe('Bazar');
    expect(weekdayNameAz(6)).toBe('Şənbə');
    expect(() => weekdayNameAz(7)).toThrow();
  });

  it('rejects invalid input', () => {
    expect(() => formatDateNumeric('30/11/2026')).toThrow();
    expect(() => formatDateAz('2026-13-01')).toThrow();
    expect(() => monthNameAz(0)).toThrow();
  });
});
