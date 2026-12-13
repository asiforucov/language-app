import type { Accent, AudioPlayer, PlayRequest } from '../types';
import type { HqState, HqStatus } from './hq-store';
import type { HqBody, HqRequest, HqResponse } from './protocol';

export interface HqWorker {
  postMessage(message: HqRequest): void;
  terminate(): void;
  onmessage: ((event: { data: HqResponse }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
}

export interface BufferSourceLike {
  buffer: unknown;
  onended: (() => void) | null;
  connect(target: unknown): unknown;
  start(): void;
  stop(): void;
}

export interface PlayContextLike {
  state: string;
  destination: unknown;
  resume(): Promise<void>;
  createBuffer(
    channels: number,
    length: number,
    rate: number,
  ): { copyToChannel(data: Float32Array, channel: number): void };
  createBufferSource(): BufferSourceLike;
}

export interface HqDeps {
  createWorker: () => HqWorker;
  createContext: () => PlayContextLike | null;
  voiceFor: (accent: Accent) => string;
  voices: readonly string[];
  initiallyReady: boolean;
  hasModel: () => Promise<boolean>;
  persistReady: (ready: boolean) => void;
  removeModel: () => Promise<void>;
  report: (patch: Partial<HqState>) => void;
}

export interface HqController extends AudioPlayer {
  ready(): boolean;
  status(): HqStatus;
  download(): Promise<void>;
  cancel(): void;
  remove(): Promise<void>;
}

interface Clip {
  samples: Float32Array;
  rate: number;
}

interface Pending {
  resolve: (message: HqResponse) => void;
  reject: (error: Error) => void;
}

const CACHE_SIZE = 40;

export function createHqController(deps: HqDeps): HqController {
  let status: HqStatus = 'idle';
  let worker: HqWorker | null = null;
  let counter = 0;
  let token = 0;
  let source: BufferSourceLike | null = null;
  let release: (() => void) | null = null;
  const pending = new Map<number, Pending>();
  const clips = new Map<string, Clip>();

  const setStatus = (next: HqStatus, patch: Partial<HqState> = {}) => {
    status = next;
    deps.report({ status: next, ...patch });
  };

  const rejectAll = (error: Error) => {
    for (const entry of pending.values()) entry.reject(error);
    pending.clear();
  };

  const discardWorker = () => {
    worker?.terminate();
    worker = null;
  };

  const handle = (message: HqResponse) => {
    if (message.type === 'progress') {
      deps.report({ loaded: message.loaded, total: message.total });
      return;
    }
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.type === 'error') entry.reject(new Error(message.message));
    else entry.resolve(message);
  };

  const ensureWorker = (): HqWorker => {
    if (worker) return worker;
    const next = deps.createWorker();
    next.onmessage = (event) => {
      handle(event.data);
    };
    next.onerror = (event) => {
      rejectAll(new Error(event.message ?? 'The voice worker stopped'));
      discardWorker();
    };
    worker = next;
    return next;
  };

  const send = (body: HqBody): Promise<HqResponse> => {
    counter += 1;
    const id = counter;
    return new Promise<HqResponse>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ensureWorker().postMessage({ ...body, id });
    });
  };

  const stop = () => {
    token += 1;
    const playing = source;
    const finish = release;
    source = null;
    release = null;
    if (playing) {
      playing.onended = null;
      try {
        playing.stop();
      } catch {
        finish?.();
        return;
      }
    }
    finish?.();
  };

  const remember = (key: string, clip: Clip) => {
    clips.delete(key);
    clips.set(key, clip);
    const oldest = clips.keys().next();
    if (clips.size > CACHE_SIZE && !oldest.done) clips.delete(oldest.value);
  };

  const unlock = (): PlayContextLike => {
    const context = deps.createContext();
    if (!context) throw new Error('This browser cannot play the voice');
    if (context.state === 'suspended') context.resume().catch(() => undefined);
    return context;
  };

  const sound = async (context: PlayContextLike, clip: Clip, mine: number) => {
    if (context.state === 'suspended') await context.resume();
    if (context.state !== 'running') throw new Error('The browser blocked the sound');
    if (mine !== token) return;
    const buffer = context.createBuffer(1, clip.samples.length, clip.rate);
    buffer.copyToChannel(clip.samples, 0);
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(context.destination);
    await new Promise<void>((resolve) => {
      release = resolve;
      node.onended = () => {
        if (source === node) source = null;
        release = null;
        resolve();
      };
      source = node;
      node.start();
    });
  };

  const generate = async (request: PlayRequest, key: string, mine: number) => {
    const reply = await send({
      type: 'speak',
      text: request.text,
      voice: deps.voiceFor(request.accent),
      speed: request.speed,
    }).catch((error: unknown) => {
      if (mine !== token) return null;
      throw error;
    });
    if (!reply) return null;
    if (reply.type !== 'audio') throw new Error('The voice did not answer');
    const clip = { samples: reply.samples, rate: reply.sampleRate };
    remember(key, clip);
    return clip;
  };

  deps.report({ status });
  if (deps.initiallyReady) {
    deps
      .hasModel()
      .then((present) => {
        if (status !== 'idle') return;
        if (present) setStatus('ready');
        else deps.persistReady(false);
      })
      .catch(() => undefined);
  }

  return {
    ready: () => status === 'ready',
    status: () => status,

    download() {
      if (status === 'downloading') return Promise.resolve();
      setStatus('downloading', { loaded: 0, total: 0, message: null });
      return send({ type: 'load', voices: [...deps.voices] }).then(
        () => {
          deps.persistReady(true);
          setStatus('ready', { message: null });
        },
        (error: Error) => {
          if (status !== 'downloading') return;
          discardWorker();
          setStatus('error', { message: error.message });
        },
      );
    },

    cancel() {
      if (status !== 'downloading') return;
      setStatus('idle', { loaded: 0, total: 0 });
      rejectAll(new Error('Cancelled'));
      discardWorker();
    },

    async remove() {
      stop();
      setStatus('idle', { loaded: 0, total: 0, message: null });
      rejectAll(new Error('Removed'));
      discardWorker();
      clips.clear();
      await deps.removeModel();
      deps.persistReady(false);
    },

    async play(request: PlayRequest) {
      if (status !== 'ready') throw new Error('The high-quality voice is not downloaded');
      stop();
      const mine = token;
      const context = unlock();
      const key = `${deps.voiceFor(request.accent)}|${request.speed}|${request.text}`;
      const clip = clips.get(key) ?? (await generate(request, key, mine));
      if (!clip || mine !== token) return;
      await sound(context, clip, mine);
    },

    stop,
  };
}
