import { clipKey } from './clip-key';
import { locate, parseManifest, type ClipLocation, type PackManifest } from './manifest';
import type { AudioPlayer, PlayRequest } from './types';

export interface PackAudio {
  src: string;
  currentTime: number;
  playbackRate: number;
  preservesPitch: boolean;
  readonly readyState: number;
  play(): Promise<void>;
  pause(): void;
  load(): void;
  addEventListener(type: string, listener: () => void, options?: { once?: boolean }): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface PackPlayerOptions {
  fallback: AudioPlayer;
  baseUrl: string;
  fetchJson?: (url: string) => Promise<unknown>;
  createAudio?: () => PackAudio;
  retryAfterMs?: number;
  skip?: (key: string) => boolean;
}

const HAVE_METADATA = 1;
const END_SLACK_MS = 40;

function defaultFetchJson(url: string): Promise<unknown> {
  return fetch(url).then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json() as Promise<unknown>;
  });
}

function defaultAudio(): PackAudio {
  const element = new Audio();
  element.preload = 'auto';
  return element;
}

function isAutoplayBlock(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotAllowedError';
}

export function createPackPlayer(
  options: PackPlayerOptions,
): AudioPlayer & { ready: () => Promise<boolean> } {
  const { fallback, baseUrl } = options;
  const fetchJson = options.fetchJson ?? defaultFetchJson;
  const createAudio = options.createAudio ?? defaultAudio;
  const retryAfter = options.retryAfterMs ?? 30_000;
  let manifest: Promise<PackManifest | null> | null = null;
  let failedAt = 0;
  let audio: PackAudio | null = null;
  let token = 0;
  let finish: (() => void) | null = null;

  const loadManifest = (): Promise<PackManifest | null> => {
    const retry = failedAt > 0 && Date.now() - failedAt > retryAfter;
    if (manifest === null || retry) {
      failedAt = 0;
      manifest = fetchJson(`${baseUrl}manifest.json`).then(
        (value) => {
          const parsed = parseManifest(value);
          if (!parsed) failedAt = Date.now();
          return parsed;
        },
        () => {
          failedAt = Date.now();
          return null;
        },
      );
    }
    return manifest;
  };

  const element = (url: string): PackAudio => {
    audio ??= createAudio();
    if (!audio.src.endsWith(url)) {
      audio.src = url;
      audio.load();
    }
    return audio;
  };

  const waitForMetadata = (target: PackAudio): Promise<void> =>
    target.readyState >= HAVE_METADATA
      ? Promise.resolve()
      : new Promise<void>((resolve, reject) => {
          const ok = () => {
            target.removeEventListener('error', bad);
            resolve();
          };
          const bad = () => {
            target.removeEventListener('loadedmetadata', ok);
            reject(new Error('The pack could not be loaded'));
          };
          target.addEventListener('loadedmetadata', ok, { once: true });
          target.addEventListener('error', bad, { once: true });
        });

  const playClip = async (location: ClipLocation, speed: number, mine: number): Promise<void> => {
    const target = element(`${baseUrl}${location.pack.file}`);
    await waitForMetadata(target);
    if (mine !== token) return;
    target.currentTime = location.start / 1000;
    target.playbackRate = speed;
    target.preservesPitch = true;
    await target.play();
    if (mine !== token) return;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, location.duration / speed + END_SLACK_MS);
      finish = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    finish = null;
    if (mine === token) target.pause();
  };

  const player = {
    async play(request: PlayRequest): Promise<void> {
      token += 1;
      const mine = token;
      finish?.();
      audio?.pause();
      fallback.stop();
      const loaded = await loadManifest();
      if (mine !== token) return;
      const key = clipKey(request.text, request.accent);
      const found = loaded && !options.skip?.(key) ? locate(loaded, key) : null;
      if (!found) {
        await fallback.play(request);
        return;
      }
      try {
        await playClip(found, request.speed, mine);
      } catch (error) {
        if (!isAutoplayBlock(error) && mine === token) await fallback.play(request);
      }
    },
    stop(): void {
      token += 1;
      finish?.();
      audio?.pause();
      fallback.stop();
    },
    async ready(): Promise<boolean> {
      return (await loadManifest()) !== null;
    },
  };
  return player;
}
