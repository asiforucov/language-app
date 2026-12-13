import { describe, expect, it } from 'vitest';
import { createRng, hashSeed } from './rng';

describe('rng', () => {
  it('is deterministic for the same seed and differs for another', () => {
    const a = createRng('2026-11-30');
    const b = createRng('2026-11-30');
    const c = createRng('2026-12-01');
    const first = Array.from({ length: 5 }, () => a.next());
    expect(Array.from({ length: 5 }, () => b.next())).toEqual(first);
    expect(Array.from({ length: 5 }, () => c.next())).not.toEqual(first);
    expect(first.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it('hashes numbers and strings consistently', () => {
    expect(hashSeed(42)).toBe(hashSeed('42'));
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
  });

  it('produces integers in range and validates the bound', () => {
    const rng = createRng(7);
    for (let i = 0; i < 200; i += 1) {
      const value = rng.int(6);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(6);
    }
    expect(() => rng.int(0)).toThrow(RangeError);
    expect(() => rng.int(1.5)).toThrow(RangeError);
    const inclusive = new Set(Array.from({ length: 300 }, () => rng.range(3, 5)));
    expect([...inclusive].sort()).toEqual([3, 4, 5]);
  });

  it('chance respects the probability extremes', () => {
    const rng = createRng(1);
    expect(Array.from({ length: 50 }, () => rng.chance(0)).some(Boolean)).toBe(false);
    expect(Array.from({ length: 50 }, () => rng.chance(1)).every(Boolean)).toBe(true);
  });

  it('shuffles without losing or duplicating items and keeps the input intact', () => {
    const rng = createRng('shuffle');
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = rng.shuffle(items);
    expect([...shuffled].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(shuffled).not.toEqual(items);
    expect(rng.shuffle([])).toEqual([]);
  });

  it('picks and samples from lists', () => {
    const rng = createRng('pick');
    expect(['a', 'b', 'c']).toContain(rng.pick(['a', 'b', 'c']));
    expect(() => rng.pick([])).toThrow(RangeError);
    const sample = rng.sample([1, 2, 3, 4, 5], 3);
    expect(sample).toHaveLength(3);
    expect(new Set(sample).size).toBe(3);
    expect(rng.sample([1, 2], 5)).toHaveLength(2);
    expect(rng.sample([1, 2], -1)).toEqual([]);
  });

  it('forks into independent but reproducible streams', () => {
    const left = createRng('seed').fork('games');
    const right = createRng('seed').fork('games');
    const other = createRng('seed').fork('stats');
    expect(left.next()).toBe(right.next());
    expect(createRng('seed').fork('games').next()).not.toBe(other.next());
  });
});
