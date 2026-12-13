import { describe, expect, it } from 'vitest';
import type { PackManifest } from '@/audio/manifest';
import type { ContentManifest } from '@/data/content-types';
import type { CefrLevel } from '@/engine/taxonomy';
import {
  cachedUrls,
  downloadPlan,
  planState,
  removeCaches,
  type CacheStorageLike,
  type DownloadProgress,
} from './offline-cache';
import { buildPlans, levelPlan, sharedPlan, type PlanInput } from './offline-plan';

const manifest: ContentManifest = {
  version: 'v1',
  chunks: {
    core: { file: 'core.aaa.json', bytes: 1000 },
    quests: { file: 'quests.bbb.json', bytes: 500 },
    toolkits: { file: 'toolkits.ccc.json', bytes: 4000 },
    'words.a1': { file: 'words.a1.ddd.json', bytes: 2000 },
    'grammar.a1': { file: 'grammar.a1.eee.json', bytes: 3000 },
    'checkpoint.a1': { file: 'checkpoint.a1.fff.json', bytes: 700 },
    'words.a2': { file: 'words.a2.ggg.json', bytes: 2500 },
    'unit.u-a1-01': { file: 'unit.u-a1-01.hhh.json', bytes: 9000 },
    'unit.u-a1-02': { file: 'unit.u-a1-02.iii.json', bytes: 9500 },
    'unit.u-a2-01': { file: 'unit.u-a2-01.jjj.json', bytes: 9800 },
  },
};

const audio: PackManifest = {
  v: 1,
  model: 'test',
  clips: {},
  packs: [
    { id: 'u-a1-01.us', unit: 'u-a1-01', accent: 'us', file: 'u-a1-01.us.1.mp3', ms: 10_000 },
    { id: 'u-a1-01.uk', unit: 'u-a1-01', accent: 'uk', file: 'u-a1-01.uk.1.mp3', ms: 11_000 },
    { id: 'u-a1-02.us', unit: 'u-a1-02', accent: 'us', file: 'u-a1-02.us.1.mp3', ms: 12_000 },
    { id: 'u-a2-01.us', unit: 'u-a2-01', accent: 'us', file: 'u-a2-01.us.1.mp3', ms: 13_000 },
    { id: 'placement.us', unit: 'placement', accent: 'us', file: 'placement.us.1.mp3', ms: 5000 },
    {
      id: 'tk-business.us',
      unit: 'tk-business',
      accent: 'us',
      file: 'tk-business.us.1.mp3',
      ms: 6000,
    },
    { id: 'lx-verbs.us', unit: 'lx-verbs', accent: 'us', file: 'lx-verbs.us.1.mp3', ms: 7000 },
  ],
};

function input(accents: PlanInput['accents'] = ['us']): PlanInput {
  return {
    baseUrl: '/',
    manifest,
    audio,
    accents,
    levels: [
      { id: 'A1', unitIds: ['u-a1-01', 'u-a1-02'] },
      { id: 'A2', unitIds: ['u-a2-01'] },
    ],
    emoji: new Map<CefrLevel, string[]>([['A1', ['1f6aa', '1f4a7', '1f6aa']]]),
  };
}

function fakeStorage(): CacheStorageLike & {
  names: () => string[];
  urls: (name: string) => string[];
} {
  const caches = new Map<string, Map<string, Response>>();
  return {
    open(name) {
      const store = caches.get(name) ?? new Map<string, Response>();
      caches.set(name, store);
      return Promise.resolve({
        match: (url) => Promise.resolve(store.get(url)),
        put: (url, response) => {
          store.set(url, response);
          return Promise.resolve();
        },
      });
    },
    delete: (name) => Promise.resolve(caches.delete(name)),
    names: () => [...caches.keys()],
    urls: (name) => [...(caches.get(name)?.keys() ?? [])],
  };
}

function okFetcher(failing: readonly string[] = []): typeof fetch {
  return ((url: string) =>
    Promise.resolve(
      failing.includes(url)
        ? new Response('nope', { status: 404 })
        : new Response(`body of ${url}`),
    )) as unknown as typeof fetch;
}

describe('the offline plan', () => {
  it('lists a level: its chunks, its units, its audio for the chosen accent and its pictures once', () => {
    const plan = levelPlan('A1', input());
    const urls = plan.items.map((item) => item.url).sort();
    expect(urls).toEqual([
      '/audio/u-a1-01.us.1.mp3',
      '/audio/u-a1-02.us.1.mp3',
      '/content/checkpoint.a1.fff.json',
      '/content/grammar.a1.eee.json',
      '/content/unit.u-a1-01.hhh.json',
      '/content/unit.u-a1-02.iii.json',
      '/content/words.a1.ddd.json',
      '/emoji/1f4a7.svg',
      '/emoji/1f6aa.svg',
    ]);
    expect(plan.bytes).toBe(plan.items.reduce((sum, item) => sum + item.bytes, 0));
    const audioBytes = plan.items.filter((item) => item.kind === 'audio').map((item) => item.bytes);
    expect(audioBytes).toEqual([60_000, 72_000]);
  });

  it('takes both accents when asked', () => {
    const plan = levelPlan('A1', input(['us', 'uk']));
    expect(plan.items.filter((item) => item.kind === 'audio')).toHaveLength(3);
  });

  it('keeps one level apart from another', () => {
    const urls = levelPlan('A2', input()).items.map((item) => item.url);
    expect(urls).toContain('/content/words.a2.ggg.json');
    expect(urls).toContain('/audio/u-a2-01.us.1.mp3');
    expect(urls.some((url) => url.includes('a1'))).toBe(false);
  });

  it('puts what every level needs in a shared plan', () => {
    const plan = sharedPlan(input());
    const urls = plan.items.map((item) => item.url).sort();
    expect(urls).toEqual([
      '/audio/lx-verbs.us.1.mp3',
      '/audio/manifest.json',
      '/audio/placement.us.1.mp3',
      '/audio/tk-business.us.1.mp3',
      '/content/core.aaa.json',
      '/content/manifest.json',
      '/content/quests.bbb.json',
      '/content/toolkits.ccc.json',
    ]);
  });

  it('offers the shared plan and only the levels that have content', () => {
    expect(buildPlans(input()).map((plan) => plan.id)).toEqual(['shared', 'A1', 'A2']);
  });

  it('works without an audio manifest', () => {
    const plan = sharedPlan({ ...input(), audio: null });
    expect(plan.items.some((item) => item.kind === 'audio' || item.url.includes('audio'))).toBe(
      false,
    );
  });
});

describe('downloading a plan', () => {
  it('stores every file in its own cache and reports progress to the end', async () => {
    const storage = fakeStorage();
    const plan = levelPlan('A1', input());
    const seen: DownloadProgress[] = [];
    const result = await downloadPlan(storage, plan, {
      fetcher: okFetcher(),
      onProgress: (progress) => seen.push(progress),
    });
    expect(result.failed).toEqual([]);
    expect(seen.at(0)).toMatchObject({ done: 0, total: plan.items.length });
    expect(seen.at(-1)).toEqual({
      done: plan.items.length,
      total: plan.items.length,
      bytes: plan.bytes,
    });
    expect(storage.urls('narenglish-audio-v1')).toHaveLength(2);
    expect(storage.urls('narenglish-content-v1')).toHaveLength(5);
    expect(storage.urls('narenglish-emoji-v1')).toHaveLength(2);
    expect(await planState(storage, plan)).toBe('full');
  });

  it('skips what is already there and fetches nothing the second time', async () => {
    const storage = fakeStorage();
    const plan = levelPlan('A1', input());
    await downloadPlan(storage, plan, { fetcher: okFetcher() });
    let calls = 0;
    const counting = ((url: string) => {
      calls += 1;
      return okFetcher()(url);
    }) as unknown as typeof fetch;
    await downloadPlan(storage, plan, { fetcher: counting });
    expect(calls).toBe(0);
  });

  it('always refreshes the manifests', async () => {
    const storage = fakeStorage();
    const plan = sharedPlan(input());
    await downloadPlan(storage, plan, { fetcher: okFetcher() });
    let calls = 0;
    const counting = ((url: string) => {
      calls += 1;
      return okFetcher()(url);
    }) as unknown as typeof fetch;
    await downloadPlan(storage, plan, { fetcher: counting });
    expect(calls).toBe(2);
  });

  it('reports the files it could not get and carries on with the rest', async () => {
    const storage = fakeStorage();
    const plan = levelPlan('A1', input());
    const result = await downloadPlan(storage, plan, {
      fetcher: okFetcher(['/audio/u-a1-02.us.1.mp3']),
    });
    expect(result.failed).toEqual(['/audio/u-a1-02.us.1.mp3']);
    expect(await planState(storage, plan)).toBe('partial');
  });

  it('can be cancelled and picks up where it stopped', async () => {
    const storage = fakeStorage();
    const plan = levelPlan('A1', input());
    const controller = new AbortController();
    let count = 0;
    const fetcher = ((url: string) => {
      count += 1;
      if (count === 3) controller.abort();
      return okFetcher()(url);
    }) as unknown as typeof fetch;
    await expect(
      downloadPlan(storage, plan, { fetcher, signal: controller.signal, concurrency: 1 }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(await planState(storage, plan)).toBe('partial');
    const rest = await downloadPlan(storage, plan, { fetcher: okFetcher() });
    expect(rest.failed).toEqual([]);
    expect(await planState(storage, plan)).toBe('full');
  });

  it('knows nothing is downloaded before the first download', async () => {
    const storage = fakeStorage();
    expect(await planState(storage, levelPlan('A1', input()))).toBe('none');
    expect((await cachedUrls(storage, levelPlan('A1', input()).items)).size).toBe(0);
  });

  it('removes whole caches', async () => {
    const storage = fakeStorage();
    await downloadPlan(storage, levelPlan('A1', input()), { fetcher: okFetcher() });
    await removeCaches(storage, ['audio']);
    expect(storage.names()).not.toContain('narenglish-audio-v1');
    expect(storage.names()).toContain('narenglish-content-v1');
  });
});
