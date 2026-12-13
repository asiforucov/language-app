import { CACHE_HQ } from '@/pwa/cache-names';
import { voiceFor } from '../voices';
import { createHqController, type HqWorker, type PlayContextLike } from './hq-controller';
import { useHqStore } from './hq-store';
import { HQ_MODEL_CACHE, HQ_VOICE_CACHE } from './protocol';

const READY_KEY = 'narenglish:hq-ready';

let context: AudioContext | null = null;

function readFlag(): boolean {
  try {
    return window.localStorage.getItem(READY_KEY) === '1';
  } catch {
    return false;
  }
}

function writeFlag(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(READY_KEY, '1');
    else window.localStorage.removeItem(READY_KEY);
  } catch {
    return;
  }
}

async function hasModel(): Promise<boolean> {
  try {
    const cache = await caches.open(HQ_MODEL_CACHE);
    const keys = await cache.keys();
    return keys.some((request) => request.url.endsWith('.onnx'));
  } catch {
    return false;
  }
}

export const hqSupported =
  typeof Worker !== 'undefined' &&
  typeof WebAssembly !== 'undefined' &&
  typeof AudioContext !== 'undefined' &&
  typeof caches !== 'undefined';

export const hqVoice = createHqController({
  createWorker: () =>
    new Worker(new URL('../../workers/hq-tts.worker.ts', import.meta.url), {
      type: 'module',
    }) as unknown as HqWorker,
  createContext: () => {
    if (typeof AudioContext === 'undefined') return null;
    context ??= new AudioContext();
    return context as unknown as PlayContextLike;
  },
  voiceFor: (accent) => voiceFor('narrator', accent),
  voices: [voiceFor('narrator', 'us'), voiceFor('narrator', 'uk')],
  initiallyReady: hqSupported && readFlag(),
  hasModel,
  persistReady: writeFlag,
  removeModel: async () => {
    if (typeof caches === 'undefined') return;
    await caches.delete(HQ_MODEL_CACHE);
    await caches.delete(HQ_VOICE_CACHE);
    await caches.delete(CACHE_HQ);
  },
  report: (patch) => {
    useHqStore.setState(patch);
  },
});
