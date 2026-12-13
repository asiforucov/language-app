import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Word } from '@/data/schemas';
import { buildCredits, libraryCredits, sourceCredits, usedSources } from './credits';
import { buildContent } from './build';
import { ASSET_CREDITS, SOURCE_CREDITS } from './credits-catalog';

const dirs: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'credits-'));
  dirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function word(sources: Word['sources'], exampleSource?: Word['sources'][number]): Word {
  return {
    id: 'w-test',
    kind: 'word',
    lemma: 'test',
    pos: 'noun',
    cefr: 'A1',
    ipa: { us: 't', uk: 't' },
    senses: [
      {
        n: 1,
        meaningAz: ['sınaq'],
        examples: [
          {
            id: 'ex-1',
            en: 'A test.',
            az: 'Sınaq.',
            ...(exampleSource ? { source: exampleSource } : {}),
          },
        ],
      },
    ],
    themes: [],
    sources,
  } as unknown as Word;
}

describe('which sources the content uses', () => {
  it('collects them from words and from their examples', () => {
    const used = usedSources([
      word([{ source: 'NGSL' }, { source: 'AUTHORED' }]),
      word([{ source: 'CEFR-J' }], { source: 'TATOEBA', ref: '123' }),
    ]);
    expect([...used].sort()).toEqual(['AUTHORED', 'CEFR-J', 'NGSL', 'TATOEBA']);
  });

  it('credits only the outside sources, in a fixed order, and never the authored text', () => {
    const entries = sourceCredits(new Set(['AUTHORED', 'TATOEBA', 'NGSL', 'BSL']));
    expect(entries.map((entry) => entry.id)).toEqual(['ngsl', 'bsl', 'tatoeba']);
    expect(sourceCredits(new Set(['AUTHORED']))).toEqual([]);
  });

  it('marks the share-alike lists so the page can say so', () => {
    expect(SOURCE_CREDITS.NGSL.shareAlike).toBe(true);
    expect(SOURCE_CREDITS['CEFR-J'].shareAlike).toBeUndefined();
  });
});

describe('the licences of the libraries', () => {
  it('reads the installed version and licence of each runtime dependency', () => {
    const dir = temp();
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ dependencies: { zeta: '^1.0.0', alpha: '2.0.0', ghost: '3.0.0' } }),
    );
    for (const [name, license, version] of [
      ['alpha', 'MIT', '2.0.1'],
      ['zeta', 'ISC', '1.2.0'],
    ] as const) {
      mkdirSync(join(dir, 'node_modules', name), { recursive: true });
      writeFileSync(
        join(dir, 'node_modules', name, 'package.json'),
        JSON.stringify({ name, version, license }),
      );
    }
    expect(libraryCredits(dir)).toEqual([
      { name: 'alpha', version: '2.0.1', licence: 'MIT' },
      { name: 'ghost', version: '3.0.0', licence: 'unknown' },
      { name: 'zeta', version: '1.2.0', licence: 'ISC' },
    ]);
  });

  it('gives an empty list when there is no package file', () => {
    expect(libraryCredits(temp())).toEqual([]);
  });

  it('lists the real dependencies of this project with a licence each', () => {
    const libraries = libraryCredits(process.cwd());
    expect(libraries.length).toBeGreaterThan(10);
    const react = libraries.find((entry) => entry.name === 'react');
    expect(react?.licence).toBe('MIT');
    expect(libraries.every((entry) => entry.licence !== 'unknown')).toBe(true);
  });
});

describe('the credits chunk', () => {
  it('always carries the voices, pictures, fonts and icons', () => {
    expect(ASSET_CREDITS.map((entry) => entry.id)).toEqual([
      'kokoro',
      'twemoji',
      'noto-sans',
      'unbounded',
      'lucide',
    ]);
    expect(buildCredits([], temp()).assets).toBe(ASSET_CREDITS);
  });

  it('is part of every content build', () => {
    const { manifest } = buildContent(join(process.cwd(), 'tests', 'fixtures', 'golden-content'));
    expect(Object.keys(manifest.chunks)).toContain('credits');
  });
});
