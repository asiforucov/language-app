import { parseManifest } from '@/audio/manifest';
import type { ContentLoader } from '@/data/content-loader';
import type { CefrLevel } from '@/engine/taxonomy';
import { CEFR_LEVELS } from '@/engine/taxonomy';
import type { PlanInput } from './offline-plan';

export type OfflineLoader = Pick<ContentLoader, 'manifest' | 'levels' | 'words'>;

export type BaseInput = Omit<PlanInput, 'accents'>;

export async function fetchAudioManifest(baseUrl: string): Promise<PlanInput['audio']> {
  try {
    const response = await fetch(`${baseUrl}audio/manifest.json`);
    if (!response.ok) return null;
    return parseManifest(await response.json());
  } catch {
    return null;
  }
}

export async function loadBaseInput(
  loader: OfflineLoader,
  baseUrl: string,
  audio: () => Promise<PlanInput['audio']> = () => fetchAudioManifest(baseUrl),
): Promise<BaseInput> {
  const [manifest, levels, audioManifest] = await Promise.all([
    loader.manifest(),
    loader.levels(),
    audio(),
  ]);
  const emoji = new Map<CefrLevel, string[]>();
  for (const level of CEFR_LEVELS) {
    const words = await loader.words(level);
    const names = words.flatMap((word) => (word.image?.kind === 'emoji' ? [word.image.value] : []));
    if (names.length > 0) emoji.set(level, [...new Set(names)]);
  }
  return { baseUrl, manifest, levels, audio: audioManifest, emoji };
}
