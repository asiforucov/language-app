import type { ContentManifest } from '@/data/content-types';
import type { Level } from '@/data/schemas';
import type { PackManifest } from '@/audio/manifest';
import type { Accent } from '@/audio/types';
import { CEFR_LEVELS, type CefrLevel } from '@/engine/taxonomy';

export type OfflineKind = 'content' | 'audio' | 'emoji' | 'manifest';

export interface OfflineItem {
  url: string;
  bytes: number;
  kind: OfflineKind;
}

export interface OfflinePlan {
  id: string;
  level: CefrLevel | null;
  items: OfflineItem[];
  bytes: number;
}

export interface PlanInput {
  baseUrl: string;
  manifest: ContentManifest;
  levels: readonly Pick<Level, 'id' | 'unitIds'>[];
  audio: PackManifest | null;
  accents: readonly Accent[];
  emoji: ReadonlyMap<CefrLevel, readonly string[]>;
}

export const SHARED_PLAN = 'shared';
export const BYTES_PER_MS = 6;

const LEVEL_PREFIXES = [
  'words',
  'chunks',
  'grammar',
  'stories',
  'dialogues',
  'readings',
  'checkpoint',
] as const;

const SHARED_AUDIO = /^(placement|tk-|lx-)/;

function total(items: readonly OfflineItem[]): number {
  return items.reduce((sum, item) => sum + item.bytes, 0);
}

function makePlan(id: string, level: CefrLevel | null, items: OfflineItem[]): OfflinePlan {
  const seen = new Set<string>();
  const unique = items.filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
  return { id, level, items: unique, bytes: total(unique) };
}

function contentItems(input: PlanInput, keep: (key: string) => boolean): OfflineItem[] {
  return Object.entries(input.manifest.chunks)
    .filter(([key]) => keep(key))
    .map(([, info]) => ({
      url: `${input.baseUrl}content/${info.file}`,
      bytes: info.bytes,
      kind: 'content' as const,
    }));
}

function audioItems(input: PlanInput, keep: (unit: string) => boolean): OfflineItem[] {
  return (input.audio?.packs ?? [])
    .filter((pack) => input.accents.includes(pack.accent) && keep(pack.unit))
    .map((pack) => ({
      url: `${input.baseUrl}audio/${pack.file}`,
      bytes: pack.ms * BYTES_PER_MS,
      kind: 'audio' as const,
    }));
}

export function sharedPlan(input: PlanInput): OfflinePlan {
  const levelKeys = new Set<string>();
  for (const level of CEFR_LEVELS) {
    for (const prefix of LEVEL_PREFIXES) levelKeys.add(`${prefix}.${level.toLowerCase()}`);
  }
  const manifests: OfflineItem[] = [
    { url: `${input.baseUrl}content/manifest.json`, bytes: 2048, kind: 'manifest' },
    ...(input.audio
      ? [{ url: `${input.baseUrl}audio/manifest.json`, bytes: 2048, kind: 'manifest' as const }]
      : []),
  ];
  return makePlan(SHARED_PLAN, null, [
    ...manifests,
    ...contentItems(input, (key) => !levelKeys.has(key) && !key.startsWith('unit.')),
    ...audioItems(input, (unit) => SHARED_AUDIO.test(unit)),
  ]);
}

export function levelPlan(level: CefrLevel, input: PlanInput): OfflinePlan {
  const lower = level.toLowerCase();
  const units = new Set(input.levels.find((entry) => entry.id === level)?.unitIds ?? []);
  const keys = new Set<string>(LEVEL_PREFIXES.map((prefix) => `${prefix}.${lower}`));
  for (const unit of units) keys.add(`unit.${unit}`);
  const emoji: OfflineItem[] = (input.emoji.get(level) ?? []).map((name) => ({
    url: `${input.baseUrl}emoji/${name}.svg`,
    bytes: 1024,
    kind: 'emoji' as const,
  }));
  return makePlan(level, level, [
    ...contentItems(input, (key) => keys.has(key)),
    ...audioItems(input, (unit) => units.has(unit)),
    ...emoji,
  ]);
}

export function buildPlans(input: PlanInput): OfflinePlan[] {
  const authored = CEFR_LEVELS.filter((level) => {
    const plan = levelPlan(level, input);
    return plan.items.some((item) => item.kind === 'content');
  });
  return [sharedPlan(input), ...authored.map((level) => levelPlan(level, input))];
}
