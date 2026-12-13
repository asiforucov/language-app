export const SAMPLE_RATE = 24_000;
export const HEAD_MS = 80;
export const TAIL_MS = 120;
const SILENCE_THRESHOLD = 0.004;
const KEEP_SAMPLES = 480;
const TARGET_RMS = 0.09;
const PEAK_LIMIT = 0.95;

export function trimSilence(samples: Float32Array): Float32Array {
  let first = 0;
  let last = samples.length - 1;
  while (first < samples.length && Math.abs(samples[first] ?? 0) < SILENCE_THRESHOLD) first += 1;
  while (last > first && Math.abs(samples[last] ?? 0) < SILENCE_THRESHOLD) last -= 1;
  if (first >= samples.length) return new Float32Array(0);
  return samples.slice(
    Math.max(0, first - KEEP_SAMPLES),
    Math.min(samples.length, last + 1 + KEEP_SAMPLES),
  );
}

export function normalizeLoudness(samples: Float32Array): Float32Array {
  if (samples.length === 0) return samples;
  let sum = 0;
  let peak = 0;
  for (const value of samples) {
    sum += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  const rms = Math.sqrt(sum / samples.length);
  if (rms === 0 || peak === 0) return samples;
  const gain = Math.min(TARGET_RMS / rms, PEAK_LIMIT / peak);
  return samples.map((value) => value * gain);
}

export function toInt16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let index = 0; index < samples.length; index += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[index] ?? 0));
    out[index] = Math.round(clamped * 32767);
  }
  return out;
}

export function msToSamples(ms: number): number {
  return Math.round((ms * SAMPLE_RATE) / 1000);
}

export function samplesToMs(samples: number): number {
  return Math.round((samples * 1000) / SAMPLE_RATE);
}

export interface PackedClip {
  key: string;
  start: number;
  duration: number;
}

export function packClips(clips: readonly { key: string; pcm: Int16Array }[]): {
  pcm: Int16Array;
  index: PackedClip[];
} {
  const head = msToSamples(HEAD_MS);
  const tail = msToSamples(TAIL_MS);
  const total = clips.reduce((sum, clip) => sum + head + clip.pcm.length + tail, 0);
  const pcm = new Int16Array(total);
  const index: PackedClip[] = [];
  let at = 0;
  for (const clip of clips) {
    const block = head + clip.pcm.length + tail;
    pcm.set(clip.pcm, at + head);
    index.push({ key: clip.key, start: samplesToMs(at), duration: samplesToMs(block) });
    at += block;
  }
  return { pcm, index };
}
