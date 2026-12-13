import { describe, expect, it } from 'vitest';
import {
  HEAD_MS,
  normalizeLoudness,
  packClips,
  samplesToMs,
  SAMPLE_RATE,
  TAIL_MS,
  toInt16,
  trimSilence,
} from './pcm';

function tone(ms: number, amplitude: number): Float32Array {
  const length = Math.round((ms * SAMPLE_RATE) / 1000);
  return Float32Array.from({ length }, (_, index) => amplitude * Math.sin(index / 6));
}

function padded(speech: Float32Array, silenceMs: number): Float32Array {
  const gap = new Float32Array(Math.round((silenceMs * SAMPLE_RATE) / 1000));
  const out = new Float32Array(gap.length * 2 + speech.length);
  out.set(speech, gap.length);
  return out;
}

describe('trimming silence', () => {
  it('cuts long silence around speech but keeps a short margin', () => {
    const speech = tone(500, 0.5);
    const trimmed = trimSilence(padded(speech, 400));
    const keptMs = samplesToMs(trimmed.length);
    expect(keptMs).toBeGreaterThan(500);
    expect(keptMs).toBeLessThan(600);
  });

  it('returns nothing for pure silence', () => {
    expect(trimSilence(new Float32Array(48_000)).length).toBe(0);
  });
});

describe('loudness', () => {
  it('brings quiet and loud clips to a similar level without clipping', () => {
    const rms = (samples: Float32Array) =>
      Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
    const quiet = normalizeLoudness(tone(400, 0.02));
    const loud = normalizeLoudness(tone(400, 0.9));
    expect(Math.abs(rms(quiet) - rms(loud))).toBeLessThan(0.02);
    expect(Math.max(...loud.map(Math.abs))).toBeLessThanOrEqual(0.951);
  });

  it('leaves silence alone', () => {
    expect(normalizeLoudness(new Float32Array(100)).every((value) => value === 0)).toBe(true);
  });
});

describe('converting', () => {
  it('maps floats to 16 bit with clamping', () => {
    expect(Array.from(toInt16(Float32Array.from([0, 1, -1, 2, -2, 0.5])))).toEqual([
      0, 32767, -32767, 32767, -32767, 16384,
    ]);
  });
});

describe('packing', () => {
  it('lays clips end to end with a silent head and tail and exact offsets', () => {
    const a = toInt16(tone(300, 0.5));
    const b = toInt16(tone(500, 0.5));
    const { pcm, index } = packClips([
      { key: 'a', pcm: a },
      { key: 'b', pcm: b },
    ]);
    const first = index[0];
    const second = index[1];
    if (!first || !second) throw new Error('missing index');
    expect(first.start).toBe(0);
    expect(first.duration).toBe(300 + HEAD_MS + TAIL_MS);
    expect(second.start).toBe(first.duration);
    expect(second.duration).toBe(500 + HEAD_MS + TAIL_MS);
    expect(samplesToMs(pcm.length)).toBe(second.start + second.duration);
    const headSamples = Math.round((HEAD_MS * SAMPLE_RATE) / 1000);
    expect(pcm.slice(0, headSamples).every((value) => value === 0)).toBe(true);
    expect(pcm[headSamples + 30]).toBe(a[30]);
  });
});
