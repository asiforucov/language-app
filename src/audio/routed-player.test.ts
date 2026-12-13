import { describe, expect, it, vi } from 'vitest';
import { createRoutedPlayer, type AudioSource } from './routed-player';
import { isSpeaking } from './speaking';
import type { AudioPlayer, PlayRequest } from './types';

function fake(): AudioPlayer & { calls: PlayRequest[]; stops: number } {
  const state = { calls: [] as PlayRequest[], stops: 0 };
  return {
    get calls() {
      return state.calls;
    },
    get stops() {
      return state.stops;
    },
    play: (request) => {
      state.calls.push(request);
      return Promise.resolve();
    },
    stop: () => {
      state.stops += 1;
    },
  };
}

const request: PlayRequest = { text: 'Hello', accent: 'us', speed: 1 };

function fakeHq(ready = true, fail = false) {
  const base = fake();
  return {
    ...base,
    get calls() {
      return base.calls;
    },
    get stops() {
      return base.stops;
    },
    ready: () => ready,
    play: (request: PlayRequest) => {
      base.calls.push(request);
      return fail ? Promise.reject(new Error('The voice stopped')) : Promise.resolve();
    },
  };
}

function make(source: AudioSource, speed = 1, withHq = true) {
  const packs = fake();
  const system = fake();
  const hq = fakeHq();
  const player = createRoutedPlayer({
    packs,
    system,
    ...(withHq ? { hq } : {}),
    source: () => source,
    speed: () => speed,
  });
  return { player, packs, system, hq };
}

describe('the routed audio player', () => {
  it('sends the sound to the player the learner chose', async () => {
    for (const [source, target] of [
      ['packs', 'packs'],
      ['system', 'system'],
      ['hq', 'hq'],
    ] as const) {
      const parts = make(source);
      await parts.player.play(request);
      expect(parts[target].calls).toEqual([request]);
    }
  });

  it('falls back to the recordings when the high-quality voice is not there', async () => {
    const { player, packs } = make('hq', 1, false);
    await player.play(request);
    expect(packs.calls).toHaveLength(1);
  });

  it('falls back to the recordings while the high-quality voice is not downloaded', async () => {
    const packs = fake();
    const hq = fakeHq(false);
    const player = createRoutedPlayer({
      packs,
      system: fake(),
      hq,
      source: () => 'hq',
      speed: () => 1,
    });
    await player.play(request);
    expect(hq.calls).toHaveLength(0);
    expect(packs.calls).toEqual([request]);
  });

  it('plays the recording when the high-quality voice fails in the middle', async () => {
    const packs = fake();
    const hq = fakeHq(true, true);
    const player = createRoutedPlayer({
      packs,
      system: fake(),
      hq,
      source: () => 'hq',
      speed: () => 1,
    });
    await player.play(request);
    expect(hq.calls).toHaveLength(1);
    expect(packs.calls).toEqual([request]);
    expect(isSpeaking()).toBe(false);
  });

  it('multiplies the speed of the request by the speed setting and keeps it sensible', async () => {
    const slow = make('packs', 0.75);
    await slow.player.play({ ...request, speed: 0.8 });
    expect(slow.packs.calls[0]?.speed).toBeCloseTo(0.6);
    const extreme = make('packs', 0.5);
    await extreme.player.play({ ...request, speed: 0.5 });
    expect(extreme.packs.calls[0]?.speed).toBe(0.4);
    const fast = make('packs', 1.5);
    await fast.player.play({ ...request, speed: 1.5 });
    expect(fast.packs.calls[0]?.speed).toBe(2);
  });

  it('reads the setting each time, so a change applies at once', async () => {
    let source: AudioSource = 'packs';
    const packs = fake();
    const system = fake();
    const player = createRoutedPlayer({ packs, system, source: () => source, speed: () => 1 });
    await player.play(request);
    source = 'system';
    await player.play(request);
    expect(packs.calls).toHaveLength(1);
    expect(system.calls).toHaveLength(1);
  });

  it('stops every player', () => {
    const { player, packs, system, hq } = make('packs');
    const spy = vi.spyOn(packs, 'stop');
    player.stop();
    expect(spy).toHaveBeenCalledOnce();
    expect(system.stops).toBe(1);
    expect(hq.stops).toBe(1);
  });

  it('tells the sound effects that speech is playing until it ends', async () => {
    let finish: () => void = () => undefined;
    const slow: AudioPlayer = {
      play: () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      stop: () => undefined,
    };
    const player = createRoutedPlayer({
      packs: slow,
      system: slow,
      source: () => 'packs',
      speed: () => 1,
    });
    const pending = player.play(request);
    expect(isSpeaking()).toBe(true);
    finish();
    await pending;
    expect(isSpeaking()).toBe(false);
  });
});
