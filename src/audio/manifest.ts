import type { Accent } from './types';

export interface PackInfo {
  id: string;
  unit: string;
  accent: Accent;
  file: string;
  ms: number;
}

export type ClipEntry = readonly [pack: number, start: number, duration: number];

export interface PackManifest {
  v: 1;
  model: string;
  packs: PackInfo[];
  clips: Record<string, ClipEntry>;
}

export function emptyManifest(model: string): PackManifest {
  return { v: 1, model, packs: [], clips: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toPack(value: unknown): PackInfo | null {
  if (!isRecord(value)) return null;
  const { id, unit, accent, file, ms } = value;
  if (typeof id !== 'string' || typeof unit !== 'string' || typeof file !== 'string') return null;
  if (accent !== 'us' && accent !== 'uk') return null;
  if (typeof ms !== 'number' || ms < 0) return null;
  return { id, unit, accent, file, ms };
}

function toClip(value: unknown): ClipEntry | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  const items: unknown[] = value;
  const [pack, start, duration] = items;
  if (typeof pack !== 'number' || !Number.isInteger(pack) || pack < 0) return null;
  if (typeof start !== 'number' || start < 0) return null;
  if (typeof duration !== 'number' || duration <= 0) return null;
  return [pack, start, duration];
}

export function parseManifest(value: unknown): PackManifest | null {
  if (!isRecord(value) || value['v'] !== 1 || typeof value['model'] !== 'string') return null;
  const rawPacks = value['packs'];
  const rawClips = value['clips'];
  if (!Array.isArray(rawPacks) || !isRecord(rawClips)) return null;
  const packs: PackInfo[] = [];
  for (const raw of rawPacks as unknown[]) {
    const pack = toPack(raw);
    if (!pack) return null;
    packs.push(pack);
  }
  const clips: Record<string, ClipEntry> = {};
  for (const [key, raw] of Object.entries(rawClips)) {
    const clip = toClip(raw);
    if (!clip || clip[0] >= packs.length) return null;
    clips[key] = clip;
  }
  return { v: 1, model: value['model'], packs, clips };
}

export function mergePack(
  manifest: PackManifest,
  info: PackInfo,
  index: readonly { key: string; start: number; duration: number }[],
): PackManifest {
  const at = manifest.packs.findIndex((pack) => pack.id === info.id);
  const position = at === -1 ? manifest.packs.length : at;
  const packs = [...manifest.packs];
  packs[position] = info;
  const clips: Record<string, ClipEntry> = {};
  for (const [key, entry] of Object.entries(manifest.clips)) {
    if (entry[0] !== position) clips[key] = entry;
  }
  for (const clip of index) clips[clip.key] = [position, clip.start, clip.duration];
  return { ...manifest, packs, clips };
}

export interface ClipLocation {
  pack: PackInfo;
  start: number;
  duration: number;
}

export function locate(manifest: PackManifest, key: string): ClipLocation | null {
  const entry = manifest.clips[key];
  const pack = entry ? manifest.packs[entry[0]] : undefined;
  return entry && pack ? { pack, start: entry[1], duration: entry[2] } : null;
}
