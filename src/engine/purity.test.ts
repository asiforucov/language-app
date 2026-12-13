import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(process.cwd(), 'src', 'engine');
const files = readdirSync(dir).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'));

const FORBIDDEN_IMPORTS = [
  /from\s+['"]react/,
  /from\s+['"]react-dom/,
  /from\s+['"]react-router/,
  /from\s+['"]dexie/,
  /from\s+['"]zustand/,
  /from\s+['"]@\/(features|components|app|audio|i18n)\//,
  /^import\s+(?!type\b)[^;]*from\s+['"]@\/data\//m,
];

const FORBIDDEN_GLOBALS = [
  /\bwindow\./,
  /\bdocument\./,
  /\blocalStorage\b/,
  /\bsessionStorage\b/,
  /\bindexedDB\b/,
  /\bnavigator\./,
  /\bfetch\(/,
  /\bMath\.random\(/,
  /\bDate\.now\(/,
  /\bnew Date\(\)/,
];

describe('engine purity', () => {
  it('has engine files to check', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  for (const file of files) {
    const source = readFileSync(join(dir, file), 'utf8');
    it(`${file} imports no UI, storage or data runtime`, () => {
      for (const pattern of FORBIDDEN_IMPORTS) expect(source, String(pattern)).not.toMatch(pattern);
    });
    it(`${file} touches no DOM, no network and no hidden clock or randomness`, () => {
      const code = file === 'clock.ts' ? source.replace('Date.now()', '') : source;
      for (const pattern of FORBIDDEN_GLOBALS) expect(code, String(pattern)).not.toMatch(pattern);
    });
  }
});
