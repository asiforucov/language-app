import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrast } from './color';

export type Theme = 'light' | 'dark';
type Tokens = Record<string, string>;

export interface Pair {
  fg: string;
  bg: string;
  min: number;
  label: string;
}

const SURFACES = ['paper', 'mist', 'ivory'] as const;
const SOFTS = ['indigo-soft', 'nar-soft', 'leaf-soft', 'brick-soft', 'saffron-soft'] as const;
const STATUS_FILLS = ['indigo', 'nar', 'leaf', 'brick', 'saffron'] as const;

export function buildPairs(): Pair[] {
  const pairs: Pair[] = [];
  for (const bg of SURFACES) {
    pairs.push({ fg: 'ink', bg, min: 7, label: `ink on ${bg}` });
    pairs.push({ fg: 'ink-2', bg, min: 4.5, label: `ink-2 on ${bg}` });
    pairs.push({ fg: 'ink-3', bg, min: 4.5, label: `ink-3 on ${bg}` });
  }
  for (const bg of SOFTS) pairs.push({ fg: 'ink', bg, min: 7, label: `ink on ${bg}` });
  for (const bg of ['paper', 'mist'] as const) {
    for (const fg of ['indigo', 'nar', 'leaf', 'brick'] as const) {
      pairs.push({ fg, bg, min: 4.5, label: `${fg} text on ${bg}` });
    }
    pairs.push({ fg: 'focus', bg, min: 3, label: `focus ring on ${bg}` });
    pairs.push({ fg: 'line-strong', bg, min: 3, label: `control border on ${bg}` });
  }
  for (const fg of ['indigo', 'nar', 'leaf', 'brick'] as const) {
    pairs.push({ fg, bg: `${fg}-soft`, min: 4.5, label: `${fg} text on ${fg}-soft` });
  }
  for (const fill of STATUS_FILLS) {
    pairs.push({ fg: `on-${fill}`, bg: fill, min: 4.5, label: `on-${fill} on ${fill}` });
  }
  for (const fill of ['indigo', 'brick'] as const) {
    for (const state of ['hover', 'active'] as const) {
      pairs.push({
        fg: `on-${fill}`,
        bg: `${fill}-${state}`,
        min: 4.5,
        label: `on-${fill} on ${fill}-${state}`,
      });
    }
  }
  for (const surface of ['mist', 'line'] as const) {
    pairs.push({ fg: 'ink', bg: surface, min: 7, label: `ink on ${surface} (hover and pressed)` });
  }
  return pairs;
}

function block(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Selector not found: ${selector}`);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`Unclosed block: ${selector}`);
}

function hexTokens(body: string): Tokens {
  const tokens: Tokens = {};
  for (const match of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})\s*;/g)) {
    const [, name, value] = match;
    if (name && value) tokens[name] = value;
  }
  return tokens;
}

export function readThemes(css: string): Record<Theme, Tokens> {
  const light = hexTokens(block(css, ':root'));
  const dark = { ...light, ...hexTokens(block(css, "[data-theme='dark']")) };
  return { light, dark };
}

export interface ContrastResult extends Pair {
  theme: Theme;
  ratio: number;
  pass: boolean;
}

export function checkContrast(css: string): ContrastResult[] {
  const themes = readThemes(css);
  const results: ContrastResult[] = [];
  for (const theme of ['light', 'dark'] as const) {
    const tokens = themes[theme];
    for (const pair of buildPairs()) {
      const fg = tokens[pair.fg];
      const bg = tokens[pair.bg];
      if (!fg || !bg) throw new Error(`Missing token for "${pair.label}" in ${theme}`);
      const ratio = contrast(fg, bg);
      results.push({ ...pair, theme, ratio, pass: ratio >= pair.min });
    }
  }
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const css = readFileSync(join(process.cwd(), 'src/styles/tokens.css'), 'utf8');
  const results = checkContrast(css);
  const failures = results.filter((r) => !r.pass);
  for (const r of failures) {
    console.error(`FAIL ${r.theme} ${r.label}: ${r.ratio.toFixed(2)} < ${r.min}`);
  }
  console.log(`contrast: ${results.length - failures.length}/${results.length} pairs pass`);
  if (failures.length > 0) process.exit(1);
}
