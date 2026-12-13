import { describe, expect, it, vi } from 'vitest';
import {
  createHqController,
  type BufferSourceLike,
  type HqDeps,
  type HqWorker,
  type PlayContextLike,
} from './hq-controller';
import type { HqRequest, HqResponse } from './protocol';

interface FakeWorker extends HqWorker {
  sent: HqRequest[];
  terminated: boolean;
  reply(message: HqResponse): void;
  fail(message: string): void;
}

function fakeWorker(): FakeWorker {
  const worker: FakeWorker = {
    sent: [],
    terminated: false,
    onmessage: null,
    onerror: null,
    postMessage(message) {
      worker.sent.push(message);
    },
    terminate() {
      worker.terminated = true;
    },
    reply(message) {
      worker.onmessage?.({ data: message });
    },
    fail(message) {
      worker.onerror?.({ message });
    },
  };
  return worker;
}

interface FakeContext extends PlayContextLike {
  sources: (BufferSourceLike & { stopped: boolean })[];
  finishAll(): void;
}

function fakeContext(state = 'running'): FakeContext {
  const context: FakeContext = {
    state,
    destination: {},
    sources: [],
    resume: () => {
      context.state = 'running';
      return Promise.resolve();
    },
    createBuffer: () => ({ copyToChannel: () => undefined }),
    createBufferSource: () => {
      const node = {
        buffer: null as unknown,
        onended: null as (() => void) | null,
        stopped: false,
        connect: () => undefined,
        start: () => undefined,
        stop() {
          node.stopped = true;
          node.onended?.();
        },
      };
      context.sources.push(node);
      return node;
    },
    finishAll() {
      for (const node of context.sources) node.onended?.();
    },
  };
  return context;
}

function setup(overrides: Partial<HqDeps> = {}) {
  const workers: FakeWorker[] = [];
  const context = fakeContext();
  const reports: Record<string, unknown>[] = [];
  const persisted: boolean[] = [];
  const removed = vi.fn(() => Promise.resolve());
  const deps: HqDeps = {
    createWorker: () => {
      const worker = fakeWorker();
      workers.push(worker);
      return worker;
    },
    createContext: () => context,
    voiceFor: (accent) => (accent === 'us' ? 'af_sarah' : 'bm_lewis'),
    voices: ['af_sarah', 'bm_lewis'],
    initiallyReady: false,
    hasModel: () => Promise.resolve(true),
    persistReady: (ready) => persisted.push(ready),
    removeModel: removed,
    report: (patch) => reports.push(patch),
    ...overrides,
  };
  const controller = createHqController(deps);
  const worker = () => {
    const last = workers.at(-1);
    if (!last) throw new Error('No worker yet');
    return last;
  };
  return { controller, workers, worker, context, reports, persisted, removed };
}

const audio = (id: number): HqResponse => ({
  type: 'audio',
  id,
  samples: new Float32Array([0, 0.1, 0.2]),
  sampleRate: 24000,
});

async function makeReady(parts: ReturnType<typeof setup>) {
  const done = parts.controller.download();
  const request = parts.worker().sent[0];
  if (!request) throw new Error('No load request');
  parts.worker().reply({ type: 'ready', id: request.id });
  await done;
}

const request = { text: 'Hello', accent: 'us', speed: 1 } as const;

describe('the high-quality voice controller', () => {
  it('starts idle and does nothing until it is downloaded', async () => {
    const { controller, workers } = setup();
    expect(controller.status()).toBe('idle');
    expect(controller.ready()).toBe(false);
    await expect(controller.play(request)).rejects.toThrow('not downloaded');
    expect(workers).toHaveLength(0);
  });

  it('trusts the saved flag only while the model files are still in the cache', async () => {
    const present = setup({ initiallyReady: true });
    await vi.waitFor(() => {
      expect(present.controller.ready()).toBe(true);
    });
    const evicted = setup({ initiallyReady: true, hasModel: () => Promise.resolve(false) });
    await vi.waitFor(() => {
      expect(evicted.persisted).toEqual([false]);
    });
    expect(evicted.controller.ready()).toBe(false);
  });

  it('downloads the model with both narrator voices and reports the progress', async () => {
    const parts = setup();
    const done = parts.controller.download();
    expect(parts.controller.status()).toBe('downloading');
    const load = parts.worker().sent[0];
    expect(load).toMatchObject({ type: 'load', voices: ['af_sarah', 'bm_lewis'] });
    parts.worker().reply({ type: 'progress', id: load?.id ?? 0, loaded: 50, total: 200 });
    expect(parts.reports.at(-1)).toEqual({ loaded: 50, total: 200 });
    parts.worker().reply({ type: 'ready', id: load?.id ?? 0 });
    await done;
    expect(parts.controller.ready()).toBe(true);
    expect(parts.persisted).toEqual([true]);
  });

  it('shows an error and drops the worker when the download fails', async () => {
    const parts = setup();
    const done = parts.controller.download();
    parts
      .worker()
      .reply({ type: 'error', id: parts.worker().sent[0]?.id ?? 0, message: 'offline' });
    await done;
    expect(parts.controller.status()).toBe('error');
    expect(parts.reports.at(-1)).toMatchObject({ status: 'error', message: 'offline' });
    expect(parts.worker().terminated).toBe(true);
    expect(parts.persisted).toEqual([]);
  });

  it('turns a crashed worker into an error', async () => {
    const parts = setup();
    const done = parts.controller.download();
    parts.worker().fail('boom');
    await done;
    expect(parts.controller.status()).toBe('error');
  });

  it('goes back to idle without an error when the learner stops the download', async () => {
    const parts = setup();
    const done = parts.controller.download();
    parts.controller.cancel();
    await done;
    expect(parts.controller.status()).toBe('idle');
    expect(parts.worker().terminated).toBe(true);
    expect(parts.reports.some((patch) => patch['status'] === 'error')).toBe(false);
  });

  it('speaks with the voice of the accent and plays the answer', async () => {
    const parts = setup();
    await makeReady(parts);
    const playing = parts.controller.play({ ...request, accent: 'uk', speed: 0.8 });
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(2);
    });
    const speak = parts.worker().sent[1];
    expect(speak).toMatchObject({ type: 'speak', text: 'Hello', voice: 'bm_lewis', speed: 0.8 });
    parts.worker().reply(audio(speak?.id ?? 0));
    await vi.waitFor(() => {
      expect(parts.context.sources).toHaveLength(1);
    });
    parts.context.finishAll();
    await playing;
  });

  it('plays a sentence it already made without asking the worker again', async () => {
    const parts = setup();
    await makeReady(parts);
    const first = parts.controller.play(request);
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(2);
    });
    parts.worker().reply(audio(parts.worker().sent[1]?.id ?? 0));
    await vi.waitFor(() => {
      expect(parts.context.sources).toHaveLength(1);
    });
    parts.context.finishAll();
    await first;
    const second = parts.controller.play(request);
    await vi.waitFor(() => {
      expect(parts.context.sources).toHaveLength(2);
    });
    parts.context.finishAll();
    await second;
    expect(parts.worker().sent).toHaveLength(2);
  });

  it('wakes a suspended audio context before playing', async () => {
    const context = fakeContext('suspended');
    const parts = setup({ createContext: () => context });
    await makeReady(parts);
    const playing = parts.controller.play(request);
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(2);
    });
    parts.worker().reply(audio(parts.worker().sent[1]?.id ?? 0));
    await vi.waitFor(() => {
      expect(context.sources).toHaveLength(1);
    });
    expect(context.state).toBe('running');
    context.finishAll();
    await playing;
  });

  it('unlocks the audio context at once, while the click is still being handled', async () => {
    const context = fakeContext('suspended');
    const parts = setup({ createContext: () => context });
    await makeReady(parts);
    const playing = parts.controller.play(request);
    expect(context.state).toBe('running');
    parts.controller.stop();
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(2);
    });
    parts.worker().reply(audio(parts.worker().sent[1]?.id ?? 0));
    await playing;
    expect(context.sources).toHaveLength(0);
  });

  it('fails so the router can fall back when the browser keeps the sound blocked', async () => {
    const context = fakeContext('suspended');
    context.resume = () => Promise.resolve();
    const parts = setup({ createContext: () => context });
    await makeReady(parts);
    const playing = parts.controller.play(request);
    const handled = playing.catch((error: Error) => error.message);
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(2);
    });
    parts.worker().reply(audio(parts.worker().sent[1]?.id ?? 0));
    await expect(handled).resolves.toBe('The browser blocked the sound');
  });

  it('passes a worker error to the caller so the router can fall back', async () => {
    const parts = setup();
    await makeReady(parts);
    const playing = parts.controller.play(request);
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(2);
    });
    parts.worker().reply({ type: 'error', id: parts.worker().sent[1]?.id ?? 0, message: 'broken' });
    await expect(playing).rejects.toThrow('broken');
  });

  it('stays silent about a sentence that a newer one replaced', async () => {
    const parts = setup();
    await makeReady(parts);
    const old = parts.controller.play(request);
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(2);
    });
    const next = parts.controller.play({ ...request, text: 'Bye' });
    parts
      .worker()
      .reply({ type: 'error', id: parts.worker().sent[1]?.id ?? 0, message: 'Replaced' });
    await expect(old).resolves.toBeUndefined();
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(3);
    });
    parts.worker().reply(audio(parts.worker().sent[2]?.id ?? 0));
    await vi.waitFor(() => {
      expect(parts.context.sources).toHaveLength(1);
    });
    parts.context.finishAll();
    await next;
  });

  it('stops the sound that is playing', async () => {
    const parts = setup();
    await makeReady(parts);
    const playing = parts.controller.play(request);
    await vi.waitFor(() => {
      expect(parts.worker().sent).toHaveLength(2);
    });
    parts.worker().reply(audio(parts.worker().sent[1]?.id ?? 0));
    await vi.waitFor(() => {
      expect(parts.context.sources).toHaveLength(1);
    });
    parts.controller.stop();
    expect(parts.context.sources[0]?.stopped).toBe(true);
    await playing;
  });

  it('removes the model, forgets the flag and goes back to idle', async () => {
    const parts = setup();
    await makeReady(parts);
    await parts.controller.remove();
    expect(parts.removed).toHaveBeenCalledOnce();
    expect(parts.persisted).toEqual([true, false]);
    expect(parts.controller.status()).toBe('idle');
    expect(parts.worker().terminated).toBe(true);
    await expect(parts.controller.play(request)).rejects.toThrow('not downloaded');
  });
});
