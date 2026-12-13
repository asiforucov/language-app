import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSfx,
  MASTER_GAIN,
  SFX_NOTES,
  type ContextLike,
  type GainLike,
  type OscillatorLike,
  type ParamLike,
  type Sfx,
} from './sfx';
import { isSpeaking, speechEnded, speechStarted } from './speaking';

interface FakeParam extends ParamLike {
  calls: [string, number, number][];
}

function param(): FakeParam {
  const calls: [string, number, number][] = [];
  return {
    value: 0,
    calls,
    setValueAtTime: (value, time) => calls.push(['set', value, time]),
    linearRampToValueAtTime: (value, time) => calls.push(['linear', value, time]),
    exponentialRampToValueAtTime: (value, time) => calls.push(['exp', value, time]),
  };
}

interface FakeOscillator extends OscillatorLike {
  frequency: FakeParam;
  started: number | null;
  stopped: number | null;
  connected: unknown[];
}

interface FakeGain extends GainLike {
  gain: FakeParam;
  connected: unknown[];
}

function fakeContext(state = 'running') {
  const oscillators: FakeOscillator[] = [];
  const gains: FakeGain[] = [];
  const destination = { name: 'destination' };
  const context: ContextLike & {
    oscillators: FakeOscillator[];
    gains: FakeGain[];
    resumed: number;
  } = {
    currentTime: 1,
    state,
    destination,
    oscillators,
    gains,
    resumed: 0,
    resume() {
      context.resumed += 1;
      context.state = 'running';
      return Promise.resolve();
    },
    createOscillator() {
      const node: FakeOscillator = {
        type: 'sine',
        frequency: param(),
        started: null,
        stopped: null,
        connected: [],
        connect(target) {
          node.connected.push(target);
        },
        start(when) {
          node.started = when;
        },
        stop(when) {
          node.stopped = when;
        },
      };
      oscillators.push(node);
      return node;
    },
    createGain() {
      const node: FakeGain = {
        gain: param(),
        connected: [],
        connect(target) {
          node.connected.push(target);
        },
      };
      gains.push(node);
      return node;
    },
  };
  return context;
}

describe('the sound effects', () => {
  it('play one oscillator per note, joined to the output through a gain', () => {
    for (const sfx of Object.keys(SFX_NOTES) as Sfx[]) {
      const context = fakeContext();
      createSfx({ createContext: () => context, enabled: () => true, busy: () => false })(sfx);
      expect(context.oscillators).toHaveLength(SFX_NOTES[sfx].length);
      for (const [index, oscillator] of context.oscillators.entries()) {
        const gain = context.gains[index];
        expect(oscillator.connected).toEqual([gain]);
        expect(gain?.connected).toEqual([context.destination]);
        expect(oscillator.started).toBeGreaterThan(1);
        expect(oscillator.stopped).toBeGreaterThan(oscillator.started ?? 0);
      }
    }
  });

  it('stay quiet: the loudest note stays at or below the master gain', () => {
    expect(MASTER_GAIN).toBeLessThanOrEqual(0.15);
    for (const notes of Object.values(SFX_NOTES)) {
      for (const note of notes) expect(note.gain).toBeLessThanOrEqual(1);
    }
    const context = fakeContext();
    createSfx({ createContext: () => context, enabled: () => true, busy: () => false })('correct');
    const peak = context.gains[0]?.gain.calls.find((call) => call[0] === 'linear');
    expect(peak?.[1]).toBeCloseTo((SFX_NOTES.correct[0]?.gain ?? 0) * MASTER_GAIN);
  });

  it('start each note at its own offset and fade it out without a click', () => {
    const context = fakeContext();
    createSfx({ createContext: () => context, enabled: () => true, busy: () => false })('complete');
    const starts = context.oscillators.map((oscillator) => oscillator.started ?? 0);
    expect(starts[1]).toBeGreaterThan(starts[0] ?? 0);
    expect(starts[3]).toBeGreaterThan(starts[2] ?? 0);
    const last = context.gains[3]?.gain.calls.at(-1);
    expect(last?.[0]).toBe('exp');
    expect(last?.[1]).toBeLessThan(0.001);
  });

  it('let the stamp thud fall in pitch', () => {
    const context = fakeContext();
    createSfx({ createContext: () => context, enabled: () => true, busy: () => false })('stamp');
    const slide = context.oscillators[0]?.frequency.calls.find((call) => call[0] === 'exp');
    expect(slide?.[1]).toBe(52);
    expect(context.oscillators[0]?.type).toBe('triangle');
  });

  it('do nothing when switched off or while someone is speaking', () => {
    const created = vi.fn(() => fakeContext());
    createSfx({ createContext: created, enabled: () => false, busy: () => false })('correct');
    createSfx({ createContext: created, enabled: () => true, busy: () => true })('correct');
    expect(created).not.toHaveBeenCalled();
  });

  it('do nothing without an audio context', () => {
    expect(() => {
      createSfx({ createContext: () => null, enabled: () => true, busy: () => false })('correct');
    }).not.toThrow();
  });

  it('wake a sleeping context before they play', async () => {
    const context = fakeContext('suspended');
    createSfx({ createContext: () => context, enabled: () => true, busy: () => false })('correct');
    expect(context.oscillators).toHaveLength(0);
    await Promise.resolve();
    await Promise.resolve();
    expect(context.resumed).toBe(1);
    expect(context.oscillators).toHaveLength(2);
  });
});

describe('the shared player', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubAudioContext() {
    const made: ReturnType<typeof fakeContext>[] = [];
    class FakeAudioContext {
      constructor() {
        const context = fakeContext();
        made.push(context);
        return context;
      }
    }
    vi.stubGlobal('AudioContext', FakeAudioContext);
    return made;
  }

  it('plays when sound is on and calm mode is off', async () => {
    const made = stubAudioContext();
    const { playSfx } = await import('./sfx-player');
    playSfx('correct');
    expect(made).toHaveLength(1);
    expect(made[0]?.oscillators).toHaveLength(2);
  });

  it('is muted by the sound switch and by calm mode', async () => {
    const made = stubAudioContext();
    const { playSfx } = await import('./sfx-player');
    const { useUiStore: store } = await import('@/app/ui-store');
    store.setState({ sound: false });
    playSfx('correct');
    store.setState({ sound: true, calm: true });
    playSfx('complete');
    expect(made).toHaveLength(0);
  });

  it('does nothing in a browser without audio support', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const { playSfx } = await import('./sfx-player');
    expect(() => {
      playSfx('stamp');
    }).not.toThrow();
  });
});

describe('knowing when speech plays', () => {
  it('counts overlapping speech', () => {
    expect(isSpeaking()).toBe(false);
    speechStarted();
    speechStarted();
    speechEnded();
    expect(isSpeaking()).toBe(true);
    speechEnded();
    speechEnded();
    expect(isSpeaking()).toBe(false);
  });
});
