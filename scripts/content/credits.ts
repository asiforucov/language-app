import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CreditEntry, CreditLibrary, Credits } from '@/data/content-types';
import type { Word } from '@/data/schemas';
import { SOURCE_NAMES, type SourceName } from '@/engine/taxonomy';
import { ASSET_CREDITS, SOURCE_CREDITS } from './credits-catalog';

interface PackageFile {
  dependencies?: Record<string, string>;
}

interface InstalledPackage {
  version?: string;
  license?: string;
  licenses?: { type?: string }[];
}

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch {
    return null;
  }
}

export function usedSources(words: readonly Word[]): Set<SourceName> {
  const used = new Set<SourceName>();
  for (const word of words) {
    for (const ref of word.sources) used.add(ref.source);
    for (const sense of word.senses) {
      for (const example of sense.examples) {
        if (example.source) used.add(example.source.source);
      }
    }
  }
  return used;
}

export function sourceCredits(used: ReadonlySet<SourceName>): CreditEntry[] {
  return SOURCE_NAMES.flatMap((name) =>
    name !== 'AUTHORED' && used.has(name) ? [SOURCE_CREDITS[name]] : [],
  );
}

export function libraryCredits(packageDir: string): CreditLibrary[] {
  const manifest = readJson<PackageFile>(join(packageDir, 'package.json'));
  if (!manifest?.dependencies) return [];
  return Object.keys(manifest.dependencies)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => {
      const installed = readJson<InstalledPackage>(
        join(packageDir, 'node_modules', name, 'package.json'),
      );
      return {
        name,
        version: installed?.version ?? manifest.dependencies?.[name] ?? '',
        licence: installed?.license ?? installed?.licenses?.[0]?.type ?? 'unknown',
      };
    });
}

export function buildCredits(words: readonly Word[], packageDir: string): Credits {
  return {
    sources: sourceCredits(usedSources(words)),
    assets: ASSET_CREDITS,
    libraries: libraryCredits(packageDir),
  };
}
