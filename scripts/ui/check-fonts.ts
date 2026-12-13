import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as fontkit from 'fontkit';

export const AZ_LETTERS = 'əƏğĞıİöÖüÜşŞçÇ';
export const IPA_LETTERS = 'θðʃʒŋɪʊɜɔæɑəˈˌːɒʌ';

interface Requirement {
  family: string;
  required: string;
}

const REQUIREMENTS: Requirement[] = [
  { family: 'unbounded', required: AZ_LETTERS },
  { family: 'noto-sans', required: AZ_LETTERS + IPA_LETTERS },
];

const FONT_IMPORT = /@fontsource\/([a-z-]+)\/([a-z-]+)-(\d+)\.css/g;

export interface FontFile {
  family: string;
  weight: string;
  path: string;
}

export function bundledFontFiles(fontsSource: string, root: string): FontFile[] {
  const files: FontFile[] = [];
  for (const match of fontsSource.matchAll(FONT_IMPORT)) {
    const [, family, subset, weight] = match;
    if (!family || !subset || !weight) continue;
    files.push({
      family,
      weight,
      path: join(
        root,
        'node_modules/@fontsource',
        family,
        'files',
        `${family}-${subset}-${weight}-normal.woff2`,
      ),
    });
  }
  return files;
}

function coverage(paths: string[]): Set<number> {
  const covered = new Set<number>();
  for (const path of paths) {
    const font = fontkit.create(readFileSync(path));
    if (!('hasGlyphForCodePoint' in font))
      throw new Error(`Font collection not supported: ${path}`);
    for (const codePoint of font.characterSet) covered.add(codePoint);
  }
  return covered;
}

export function missingGlyphs(paths: string[], required: string): string[] {
  const covered = coverage(paths);
  return [...new Set([...required])].filter((char) => !covered.has(char.codePointAt(0) ?? -1));
}

export function checkFonts(root: string): { family: string; weight: string; missing: string[] }[] {
  const source = readFileSync(join(root, 'src/styles/fonts.ts'), 'utf8');
  const files = bundledFontFiles(source, root);
  const results: { family: string; weight: string; missing: string[] }[] = [];
  for (const { family, required } of REQUIREMENTS) {
    const weights = [...new Set(files.filter((f) => f.family === family).map((f) => f.weight))];
    if (weights.length === 0) results.push({ family, weight: 'none', missing: [...required] });
    for (const weight of weights) {
      const paths = files
        .filter((f) => f.family === family && f.weight === weight)
        .map((f) => f.path);
      results.push({ family, weight, missing: missingGlyphs(paths, required) });
    }
  }
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const results = checkFonts(process.cwd());
  let failed = false;
  for (const { family, weight, missing } of results) {
    const status = missing.length === 0 ? 'ok' : `MISSING ${missing.join(' ')}`;
    console.log(`${family} ${weight}: ${status}`);
    if (missing.length > 0) failed = true;
  }
  if (failed) process.exit(1);
}
