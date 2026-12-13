import { describe, expect, it } from 'vitest';
import { emptyManifest, locate, mergePack, parseManifest, type PackInfo } from './manifest';

const one: PackInfo = {
  id: 'u-a0-01.us',
  unit: 'u-a0-01',
  accent: 'us',
  file: 'one.mp3',
  ms: 5000,
};
const two: PackInfo = {
  id: 'u-a0-02.us',
  unit: 'u-a0-02',
  accent: 'us',
  file: 'two.mp3',
  ms: 3000,
};

describe('pack manifest', () => {
  it('adds packs and finds clips in them', () => {
    let manifest = emptyManifest('test');
    manifest = mergePack(manifest, one, [
      { key: 'us-a', start: 0, duration: 1200 },
      { key: 'us-b', start: 1200, duration: 800 },
    ]);
    manifest = mergePack(manifest, two, [{ key: 'us-c', start: 0, duration: 900 }]);
    expect(locate(manifest, 'us-b')).toEqual({ pack: one, start: 1200, duration: 800 });
    expect(locate(manifest, 'us-c')?.pack.file).toBe('two.mp3');
    expect(locate(manifest, 'us-zzz')).toBeNull();
  });

  it('replaces a pack in place and drops the clips it no longer holds', () => {
    let manifest = emptyManifest('test');
    manifest = mergePack(manifest, one, [
      { key: 'us-a', start: 0, duration: 1200 },
      { key: 'us-b', start: 1200, duration: 800 },
    ]);
    manifest = mergePack(manifest, two, [{ key: 'us-c', start: 0, duration: 900 }]);
    const rebuilt = { ...one, file: 'one-v2.mp3', ms: 2500 };
    manifest = mergePack(manifest, rebuilt, [{ key: 'us-a', start: 100, duration: 1000 }]);
    expect(manifest.packs).toHaveLength(2);
    expect(locate(manifest, 'us-a')).toEqual({ pack: rebuilt, start: 100, duration: 1000 });
    expect(locate(manifest, 'us-b')).toBeNull();
    expect(locate(manifest, 'us-c')?.pack.id).toBe('u-a0-02.us');
  });

  it('survives a JSON round trip and rejects damaged data', () => {
    const manifest = mergePack(emptyManifest('test'), one, [
      { key: 'us-a', start: 0, duration: 1200 },
    ]);
    expect(parseManifest(JSON.parse(JSON.stringify(manifest)))).toEqual(manifest);
    expect(parseManifest({ v: 2 })).toBeNull();
    expect(parseManifest({ ...manifest, clips: { x: [5, 0, 10] } })).toBeNull();
    expect(parseManifest({ ...manifest, clips: { x: [0, 0, 0] } })).toBeNull();
  });
});
