import { describe, expect, it } from 'vitest';
import {
  isKnown,
  itemMastery,
  KNOWN_THRESHOLD,
  overallMastery,
  recencyWeight,
  skillMastery,
  wordsKnown,
} from './mastery';

const NOW = new Date('2026-12-01T12:00:00.000Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);

describe('item mastery', () => {
  it('is zero until the item has been reviewed', () => {
    expect(
      itemMastery({ reviewed: false, retrievability: 1, stabilityDays: 90, recent: [true] }),
    ).toBe(0);
  });

  it('grows with retrievability, stability and recent accuracy', () => {
    const weak = itemMastery({
      reviewed: true,
      retrievability: 0.5,
      stabilityDays: 1,
      recent: [false, false, true],
    });
    const medium = itemMastery({
      reviewed: true,
      retrievability: 0.85,
      stabilityDays: 10,
      recent: [true, true, false, true],
    });
    const strong = itemMastery({
      reviewed: true,
      retrievability: 0.97,
      stabilityDays: 60,
      recent: [true, true, true, true, true],
    });
    expect(weak).toBeLessThan(medium);
    expect(medium).toBeLessThan(strong);
    expect(strong).toBeGreaterThan(0.95);
    expect(isKnown(strong)).toBe(true);
    expect(isKnown(weak)).toBe(false);
  });

  it('uses only the last five attempts and assumes 50 percent with none', () => {
    const base = { reviewed: true, retrievability: 0.8, stabilityDays: 10 };
    const old = itemMastery({
      ...base,
      recent: [false, false, false, true, true, true, true, true],
    });
    const same = itemMastery({ ...base, recent: [true, true, true, true, true] });
    expect(old).toBeCloseTo(same, 10);
    const none = itemMastery({ ...base, recent: [] });
    const half = itemMastery({ ...base, recent: [true, false] });
    expect(none).toBeCloseTo(half, 10);
  });

  it('stays within zero and one for extreme inputs', () => {
    expect(
      itemMastery({ reviewed: true, retrievability: 3, stabilityDays: 1e6, recent: [true] }),
    ).toBeLessThanOrEqual(1);
    expect(
      itemMastery({ reviewed: true, retrievability: -1, stabilityDays: -5, recent: [false] }),
    ).toBeGreaterThanOrEqual(0);
  });

  it('counts known words at the threshold', () => {
    expect(KNOWN_THRESHOLD).toBe(0.8);
    expect(isKnown(0.8)).toBe(true);
    expect(isKnown(0.79)).toBe(false);
    expect(wordsKnown([0.9, 0.8, 0.5, 0, 0.81])).toBe(3);
  });
});

describe('skill mastery', () => {
  it('averages items per skill and ignores skills without items', () => {
    const result = skillMastery(
      [
        { skill: 'vocabulary', level: 'A1', mastery: 0.8, lastSeen: daysAgo(1) },
        { skill: 'vocabulary', level: 'A1', mastery: 0.4, lastSeen: daysAgo(1) },
        { skill: 'grammar', level: 'A1', mastery: 0.5, lastSeen: daysAgo(1) },
      ],
      NOW,
    );
    expect(result.vocabulary).toBeCloseTo(0.6, 10);
    expect(result.grammar).toBeCloseTo(0.5, 10);
    expect(result.speaking).toBeUndefined();
    expect(overallMastery(result)).toBeCloseTo(0.55, 10);
    expect(overallMastery({})).toBe(0);
  });

  it('weights recent practice more than old practice', () => {
    const result = skillMastery(
      [
        { skill: 'listening', level: 'A1', mastery: 0.9, lastSeen: daysAgo(0) },
        { skill: 'listening', level: 'A1', mastery: 0.3, lastSeen: daysAgo(120) },
      ],
      NOW,
    );
    expect(result.listening).toBeGreaterThan(0.75);
  });

  it('weights higher levels a little more', () => {
    const result = skillMastery(
      [
        { skill: 'reading', level: 'A0', mastery: 1, lastSeen: daysAgo(1) },
        { skill: 'reading', level: 'C1', mastery: 0, lastSeen: daysAgo(1) },
      ],
      NOW,
    );
    expect(result.reading).toBeLessThan(0.5);
  });

  it('keeps a minimum recency weight and handles the future', () => {
    expect(recencyWeight(daysAgo(10_000), NOW)).toBe(0.1);
    expect(recencyWeight(new Date(NOW.getTime() + 86_400_000), NOW)).toBe(1);
    expect(recencyWeight(daysAgo(30), NOW)).toBeCloseTo(0.5, 10);
  });
});
