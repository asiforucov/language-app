import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkContrast, readThemes } from './check-contrast';

const css = readFileSync('src/styles/tokens.css', 'utf8');

describe('token contrast gate', () => {
  it('passes for the shipped tokens in both themes', () => {
    const failures = checkContrast(css).filter((r) => !r.pass);
    expect(failures.map((f) => `${f.theme} ${f.label} ${f.ratio.toFixed(2)}`)).toEqual([]);
  });

  it('reads light and dark palettes and lets dark inherit missing tokens', () => {
    const themes = readThemes(css);
    expect(themes.light['ink']).toBe('#1f1a2e');
    expect(themes.dark['ink']).toBe('#eceaf2');
    expect(themes.dark['on-saffron']).toBe('#1f1a2e');
  });

  it('rejects a palette with a low contrast text colour', () => {
    const broken = css.replace('--ink-3: #655f7c;', '--ink-3: #c9c6d6;');
    const failures = checkContrast(broken).filter((r) => !r.pass);
    expect(failures.some((f) => f.fg === 'ink-3' && f.theme === 'light')).toBe(true);
  });

  it('throws when a required token is missing', () => {
    const broken = css.replace('--focus: #2b3a8c;', '');
    expect(() => checkContrast(broken)).toThrow(/Missing token/);
  });
});
