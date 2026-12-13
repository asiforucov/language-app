import type { Resource } from '@/data/schemas';
import { NO_THEMES, themeFit } from '@/engine/interests';
import { CEFR_LEVELS, cefrIndex, type CefrLevel, type Theme } from '@/engine/taxonomy';

export const LENGTHS = ['short', 'medium', 'long'] as const;
export type Length = (typeof LENGTHS)[number];

export interface MediaFilters {
  level: CefrLevel | 'all';
  type: Resource['type'] | 'all';
  theme: Theme | 'all';
  accent: Resource['accent'] | 'all';
  length: Length | 'all';
}

export function lengthOf(minutes: number | undefined): Length | null {
  if (minutes === undefined) return null;
  if (minutes <= 10) return 'short';
  if (minutes <= 30) return 'medium';
  return 'long';
}

export function filterResources(resources: readonly Resource[], filters: MediaFilters): Resource[] {
  return resources.filter(
    (resource) =>
      (filters.level === 'all' || resource.levels.includes(filters.level)) &&
      (filters.type === 'all' || resource.type === filters.type) &&
      (filters.theme === 'all' || resource.themes.includes(filters.theme)) &&
      (filters.accent === 'all' || resource.accent === filters.accent) &&
      (filters.length === 'all' || lengthOf(resource.minutes) === filters.length),
  );
}

export function sortResources(
  resources: readonly Resource[],
  level: CefrLevel,
  preferred: ReadonlySet<string> = NO_THEMES,
): Resource[] {
  const distance = (resource: Resource) =>
    resource.levels.includes(level)
      ? 0
      : Math.min(...resource.levels.map((own) => Math.abs(cefrIndex(own) - cefrIndex(level)))) + 1;
  return [...resources].sort(
    (a, b) =>
      distance(a) - distance(b) ||
      themeFit(b.themes, preferred) - themeFit(a.themes, preferred) ||
      a.title.localeCompare(b.title, 'en'),
  );
}

export function howToUse(
  resource: Resource,
  level: CefrLevel,
): { level: CefrLevel; text: string } | null {
  const order = [
    ...CEFR_LEVELS.slice(0, cefrIndex(level) + 1).reverse(),
    ...CEFR_LEVELS.slice(cefrIndex(level) + 1),
  ];
  for (const candidate of order) {
    const text = resource.howToUseAz[candidate];
    if (text) return { level: candidate, text };
  }
  return null;
}

export function linkOf(resource: Resource): string {
  return resource.url ?? resource.searchUrl ?? '';
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | 'all' {
  return allowed.find((candidate) => candidate === value) ?? 'all';
}

export function parseFilters(
  params: URLSearchParams,
  defaultLevel: CefrLevel | 'all',
  resources: readonly Resource[],
): MediaFilters {
  const rawLevel = params.get('level');
  const level =
    rawLevel === 'all'
      ? 'all'
      : (CEFR_LEVELS.find((candidate) => candidate === rawLevel?.toUpperCase()) ?? defaultLevel);
  const types = [...new Set(resources.map((resource) => resource.type))];
  const themes = [...new Set(resources.flatMap((resource) => resource.themes))];
  return {
    level,
    type: oneOf(params.get('type'), types),
    theme: oneOf(params.get('theme'), themes),
    accent: oneOf(params.get('accent'), ['us', 'uk', 'mixed', 'other'] as const),
    length: oneOf(params.get('length'), LENGTHS),
  };
}
