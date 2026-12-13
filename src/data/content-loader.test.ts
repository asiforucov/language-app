import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildContent } from '../../scripts/content/build';
import { createContentLoader, type FetchJson } from './content-loader';

const built = buildContent(join(process.cwd(), 'tests', 'fixtures', 'golden-content'));
const byName = new Map(built.files.map((file) => [file.name, file.json]));

function fetcher(): { fetchJson: FetchJson; calls: string[] } {
  const calls: string[] = [];
  const fetchJson: FetchJson = (url) => {
    calls.push(url);
    const name = url.replace('/content/', '');
    if (name === 'manifest.json') return Promise.resolve(built.manifest);
    const json = byName.get(name);
    return json === undefined
      ? Promise.reject(new Error(`404 ${url}`))
      : Promise.resolve(JSON.parse(json));
  };
  return { fetchJson, calls };
}

describe('content loader', () => {
  it('lists levels and unit summaries from the core chunk', async () => {
    const loader = createContentLoader(fetcher().fetchJson);
    const levels = await loader.levels();
    expect(levels.map((level) => level.id)).toEqual(['A0', 'A1', 'A2', 'B1', 'B2', 'C1']);
    const units = await loader.unitSummaries();
    expect(units).toHaveLength(1);
    expect(units[0]).toMatchObject({
      id: 'u-a1-01',
      wordCount: 15,
      exerciseCount: 37,
      hasStory: true,
    });
  });

  it('loads a unit and level lists, and returns empty lists for levels without content', async () => {
    const loader = createContentLoader(fetcher().fetchJson);
    expect((await loader.unit('u-a1-01'))?.lessons).toHaveLength(9);
    expect(await loader.unit('u-a1-99')).toBeNull();
    expect((await loader.words('A1')).length).toBe(16);
    expect((await loader.words('B2')).length).toBe(0);
    expect((await loader.chunks('A1')).length).toBe(11);
    expect((await loader.grammar('A1')).length).toBe(2);
    expect((await loader.stories('A1')).length).toBe(1);
    expect((await loader.dialogues('A1')).length).toBe(2);
    expect((await loader.readings('A1')).length).toBe(0);
    expect((await loader.minimalPairs()).length).toBe(3);
    expect((await loader.resources()).length).toBe(7);
  });

  it('builds a unit context with earlier-level words and sense lookup', async () => {
    const loader = createContentLoader(fetcher().fetchJson);
    const context = await loader.unitContext('u-a1-01');
    expect(context).not.toBeNull();
    expect(context?.words.has('w-developer')).toBe(true);
    expect(context?.chunks.size).toBe(11);
    expect(context?.grammar.has('g-a1-be-present')).toBe(true);
    expect(context?.story?.id).toBe('st-a1-01');
    expect(context?.dialogues).toHaveLength(2);
    expect(context?.exercises.size).toBe(37);
    expect(context?.sense('w-name#1')?.sense.meaningAz[0]).toBeTruthy();
    expect(context?.sense('w-name#9')).toBeUndefined();
    expect(context?.sense('w-ghost#1')).toBeUndefined();
    expect(await loader.unitContext('u-b1-01')).toBeNull();
  });

  it('fetches every chunk only once and retries after a failure', async () => {
    const { fetchJson, calls } = fetcher();
    const loader = createContentLoader(fetchJson);
    await Promise.all([loader.words('A1'), loader.words('A1'), loader.unit('u-a1-01')]);
    expect(calls.filter((url) => url.includes('words.a1')).length).toBe(1);
    expect(calls.filter((url) => url.includes('manifest')).length).toBe(1);

    let failing = true;
    const flaky: FetchJson = (url) => {
      if (failing && url.endsWith('manifest.json')) return Promise.reject(new Error('offline'));
      return fetchJson(url);
    };
    const retry = createContentLoader(flaky);
    await expect(retry.levels()).rejects.toThrow('offline');
    failing = false;
    expect((await retry.levels()).length).toBe(6);
  });

  it('honours a custom base url', async () => {
    const seen = vi.fn(fetcher().fetchJson);
    const loader = createContentLoader(
      (url) => seen(url.replace('/files/', '/content/')),
      '/files/',
    );
    await loader.manifest();
    expect(seen).toHaveBeenCalledWith('/content/manifest.json');
  });
});
