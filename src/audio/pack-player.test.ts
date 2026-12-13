import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clipKey } from './clip-key';
import { emptyManifest, mergePack } from './manifest';
import { createPackPlayer, type PackAudio } from './pack-player';
import { createRecordingPlayer } from './context';

class FakeAudio implements PackAudio {
  src = '';
  currentTime = 0;
  playbackRate = 1;
  preservesPitch = false;
  readyState = 0;
  plays = 0;
  pauses = 0;
  loads: string[] = [];
  fail: 'load' | 'play' | 'blocked' | null = null;
  private listeners = new Map<string, (() => void)[]>();

  load(): void {
    this.loads.push(this.src);
    queueMicrotask(() => {
      if (this.fail === 'load') this.emit('error');
      else {
        this.readyState = 4;
        this.emit('loadedmetadata');
      }
    });
  }
  play(): Promise<void> {
    if (this.fail === 'play') return Promise.reject(new Error('boom'));
    if (this.fail === 'blocked') {
      return Promise.reject(new DOMException('blocked', 'NotAllowedError'));
    }
    this.plays += 1;
    return Promise.resolve();
  }
  pause(): void {
    this.pauses += 1;
  }
  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((entry) => entry !== listener),
    );
  }
  private emit(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
    this.listeners.set(type, []);
  }
}

const manifest = mergePack(
  emptyManifest('test'),
  { id: 'u-a0-01.us', unit: 'u-a0-01', accent: 'us', file: 'u-a0-01.us.abc.mp3', ms: 9000 },
  [{ key: clipKey('Good morning!', 'us'), start: 2000, duration: 1500 }],
);

function setup(overrides: { fetchJson?: (url: string) => Promise<unknown> } = {}) {
  const audio = new FakeAudio();
  const fallback = createRecordingPlayer();
  const fetched: string[] = [];
  const player = createPackPlayer({
    fallback,
    baseUrl: '/audio/',
    createAudio: () => audio,
    fetchJson:
      overrides.fetchJson ??
      ((url) => {
        fetched.push(url);
        return Promise.resolve(manifest);
      }),
    retryAfterMs: 1000,
  });
  return { audio, fallback, player, fetched };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('playing from packs', () => {
  it('seeks to the clip, plays it at the asked speed with the pitch kept and stops at its end', async () => {
    const { audio, fallback, player, fetched } = setup();
    const done = player.play({ text: 'Good morning!', accent: 'us', speed: 0.8 });
    await vi.advanceTimersByTimeAsync(0);
    expect(audio.src).toBe('/audio/u-a0-01.us.abc.mp3');
    expect(audio.currentTime).toBe(2);
    expect(audio.playbackRate).toBe(0.8);
    expect(audio.preservesPitch).toBe(true);
    expect(audio.plays).toBe(1);
    const pausesBefore = audio.pauses;
    await vi.advanceTimersByTimeAsync(1500 / 0.8 + 100);
    await done;
    expect(audio.pauses).toBeGreaterThan(pausesBefore);
    expect(fallback.calls).toHaveLength(0);
    expect(fetched).toEqual(['/audio/manifest.json']);
  });

  it('loads the manifest once and the pack only when it changes', async () => {
    const { audio, player, fetched } = setup();
    for (let turn = 0; turn < 2; turn += 1) {
      const done = player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
      await vi.advanceTimersByTimeAsync(2000);
      await done;
    }
    expect(fetched).toHaveLength(1);
    expect(audio.loads).toEqual(['/audio/u-a0-01.us.abc.mp3']);
  });

  it('matches the text the way every view spells it', async () => {
    const { audio, fallback, player } = setup();
    const done = player.play({ text: '  Good   morning!  ', accent: 'us', speed: 1 });
    await vi.advanceTimersByTimeAsync(2000);
    await done;
    expect(audio.plays).toBe(1);
    expect(fallback.calls).toHaveLength(0);
  });

  it('speaks with the voice fallback when the pack has no clip for the text or the accent', async () => {
    const { audio, fallback, player } = setup();
    await player.play({ text: 'Something new', accent: 'us', speed: 1 });
    await player.play({ text: 'Good morning!', accent: 'uk', speed: 1 });
    expect(audio.plays).toBe(0);
    expect(fallback.calls.map((call) => call.text)).toEqual(['Something new', 'Good morning!']);
  });

  it('falls back when the manifest cannot be fetched and tries again later', async () => {
    let healthy = false;
    const { audio, fallback, player } = setup({
      fetchJson: () => (healthy ? Promise.resolve(manifest) : Promise.reject(new Error('offline'))),
    });
    await player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
    expect(fallback.calls).toHaveLength(1);
    expect(await player.ready()).toBe(false);
    healthy = true;
    await vi.advanceTimersByTimeAsync(1500);
    const done = player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
    await vi.advanceTimersByTimeAsync(2000);
    await done;
    expect(audio.plays).toBe(1);
    expect(await player.ready()).toBe(true);
  });

  it('falls back when the pack file fails to load or to play', async () => {
    const loadFail = setup();
    loadFail.audio.fail = 'load';
    await loadFail.player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
    expect(loadFail.fallback.calls).toHaveLength(1);

    const playFail = setup();
    playFail.audio.fail = 'play';
    await playFail.player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
    expect(playFail.fallback.calls).toHaveLength(1);
  });

  it('stays quiet when the browser blocks autoplay, instead of speaking over it', async () => {
    const { audio, fallback, player } = setup();
    audio.fail = 'blocked';
    await player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
    expect(fallback.calls).toHaveLength(0);
  });

  it('a new request cuts the one that is playing and stop silences everything', async () => {
    const { audio, player } = setup();
    const first = player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
    await vi.advanceTimersByTimeAsync(10);
    const second = player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
    await vi.advanceTimersByTimeAsync(10);
    await first;
    expect(audio.plays).toBe(2);
    player.stop();
    await second;
    expect(audio.pauses).toBeGreaterThan(0);
  });

  it('speaks with the voice fallback for a clip the learner reported', async () => {
    const audio = new FakeAudio();
    const fallback = createRecordingPlayer();
    const flagged = new Set([clipKey('Good morning!', 'us')]);
    const player = createPackPlayer({
      fallback,
      baseUrl: '/audio/',
      createAudio: () => audio,
      fetchJson: () => Promise.resolve(manifest),
      skip: (key) => flagged.has(key),
    });
    await player.play({ text: 'Good morning!', accent: 'us', speed: 1 });
    expect(audio.plays).toBe(0);
    expect(fallback.calls).toHaveLength(1);
  });
});
