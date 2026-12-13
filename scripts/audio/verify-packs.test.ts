import { describe, expect, it } from 'vitest';
import { emptyManifest, mergePack } from '@/audio/manifest';
import { checkManifest, missingClips } from './verify-packs';

function manifest() {
  return mergePack(
    emptyManifest('test'),
    { id: 'u-a0-01.us', unit: 'u-a0-01', accent: 'us', file: 'a.mp3', ms: 10_000 },
    [
      { key: 'us-a', start: 0, duration: 4000 },
      { key: 'us-b', start: 4000, duration: 6000 },
    ],
  );
}

describe('checking a manifest', () => {
  it('accepts a pack whose file exists and fits its length', () => {
    expect(checkManifest(manifest(), () => 60_000)).toEqual([]);
  });

  it('reports a missing file, a truncated file and a clip that runs past the end', () => {
    expect(checkManifest(manifest(), () => null)[0]?.message).toMatch(/missing/);
    expect(checkManifest(manifest(), () => 10_000)[0]?.message).toMatch(/does not fit/);
    const broken = mergePack(manifest(), manifest().packs[0] ?? (undefined as never), [
      { key: 'us-late', start: 9000, duration: 3000 },
    ]);
    expect(checkManifest(broken, () => 60_000).some((p) => /ends after/.test(p.message))).toBe(
      true,
    );
  });
});

describe('looking for clips that should exist', () => {
  const plans = [
    {
      id: 'u-a0-01.us',
      unit: 'u-a0-01',
      clips: [
        { key: 'us-a', text: 'Hello' },
        { key: 'us-zzz', text: 'Missing sentence' },
      ],
    },
    { id: 'u-a0-02.us', unit: 'u-a0-02', clips: [{ key: 'us-q', text: 'Not built yet' }] },
  ];

  it('flags a missing clip only for units that already have a pack', () => {
    expect(missingClips(manifest(), plans)).toEqual([
      { where: 'u-a0-01.us', message: 'no clip for "Missing sentence"' },
    ]);
  });
});
