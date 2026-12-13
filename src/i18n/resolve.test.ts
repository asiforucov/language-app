import { describe, expect, it } from 'vitest';
import { interpolate, modeFor, resolveEntry } from './resolve';
import { entry, LEVELS, type Tier } from './types';

const sample = entry('Təkrar', 'Review', 'nav');
const tiers: Tier[] = ['nav', 'instruction', 'explanation', 'system'];

describe('progressive English resolver', () => {
  it('keeps everything in Azerbaijani at A0 and A1', () => {
    for (const level of ['A0', 'A1'] as const) {
      for (const tier of tiers) expect(modeFor(level, tier, 'auto')).toBe('az');
    }
  });

  it('adds an English secondary line to navigation and instructions at A2', () => {
    expect(resolveEntry(sample, 'A2', 'auto')).toEqual({
      text: 'Təkrar',
      lang: 'az',
      secondary: { text: 'Review', lang: 'en' },
    });
    expect(modeFor('A2', 'explanation', 'auto')).toBe('az');
    expect(modeFor('A2', 'system', 'auto')).toBe('az');
  });

  it('moves navigation to English at B1 while system messages stay Azerbaijani', () => {
    expect(resolveEntry(sample, 'B1', 'auto')).toEqual({
      text: 'Review',
      lang: 'en',
    });
    expect(modeFor('B1', 'instruction', 'auto')).toBe('en+az');
    expect(modeFor('B1', 'system', 'auto')).toBe('az');
  });

  it('gives English first with Azerbaijani on tap for instructions at B2', () => {
    const resolved = resolveEntry(entry('Seç', 'Choose', 'instruction'), 'B2', 'auto');
    expect(resolved).toEqual({
      text: 'Choose',
      lang: 'en',
      onTap: { text: 'Seç', lang: 'az' },
    });
    expect(modeFor('B2', 'explanation', 'auto')).toBe('en+az');
    expect(modeFor('B2', 'system', 'auto')).toBe('az');
  });

  it('switches system messages to English only at C1', () => {
    expect(modeFor('C1', 'system', 'auto')).toBe('en');
    expect(modeFor('C1', 'instruction', 'auto')).toBe('en');
    expect(modeFor('C1', 'explanation', 'auto')).toBe('en+az');
  });

  it('lets the manual preference override the level', () => {
    for (const level of LEVELS) {
      for (const tier of tiers) expect(modeFor(level, tier, 'az')).toBe('az');
    }
    expect(modeFor('A0', 'nav', 'en')).toBe('en');
    expect(modeFor('A0', 'system', 'en')).toBe('en+az');
  });
});

describe('interpolate', () => {
  it('replaces known placeholders and keeps unknown ones', () => {
    expect(interpolate('Təkrar üçün {count} kart var', { count: 62 })).toBe(
      'Təkrar üçün 62 kart var',
    );
    expect(interpolate('Hello {name}', {})).toBe('Hello {name}');
    expect(interpolate('Plain')).toBe('Plain');
  });
});
