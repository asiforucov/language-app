import { describe, expect, it } from 'vitest';
import { contrast, luminance, mix, parseHex, toHex } from './color';

describe('color', () => {
  it('parses six and three digit hex', () => {
    expect(parseHex('#2B3A8C')).toEqual([43, 58, 140]);
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
  });

  it('rejects invalid hex', () => {
    expect(() => parseHex('#12')).toThrow();
    expect(() => parseHex('#GGGGGG')).toThrow();
  });

  it('round trips toHex', () => {
    expect(toHex([43, 58, 140])).toBe('#2B3A8C');
  });

  it('computes luminance extremes', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(luminance('#000000')).toBeCloseTo(0, 5);
  });

  it('computes the WCAG ratio for black on white as 21', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 3);
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21, 3);
  });

  it('mixes colours linearly in sRGB', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mix('#FF0000', '#FFFFFF', 1)).toBe('#FF0000');
  });
});
