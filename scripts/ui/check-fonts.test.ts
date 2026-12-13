import { describe, expect, it } from 'vitest';
import { AZ_LETTERS, bundledFontFiles, checkFonts, missingGlyphs } from './check-fonts';

describe('font glyph gate', () => {
  it('finds every bundled font and all required glyphs', () => {
    const results = checkFonts(process.cwd());
    expect(results.length).toBeGreaterThan(0);
    expect(results.filter((r) => r.missing.length > 0)).toEqual([]);
  });

  it('parses font imports into file paths', () => {
    const files = bundledFontFiles("import '@fontsource/noto-sans/latin-ext-400.css';", '/root');
    expect(files).toEqual([
      {
        family: 'noto-sans',
        weight: '400',
        path: '/root/node_modules/@fontsource/noto-sans/files/noto-sans-latin-ext-400-normal.woff2',
      },
    ]);
  });

  it('reports glyphs a subset does not cover', () => {
    const latinOnly = bundledFontFiles(
      "import '@fontsource/noto-sans/latin-400.css';",
      process.cwd(),
    );
    const missing = missingGlyphs(
      latinOnly.map((f) => f.path),
      `${AZ_LETTERS}θ`,
    );
    expect(missing).toContain('θ');
  });
});
