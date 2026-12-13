import { CACHE_AUDIO, CACHE_CONTENT, CACHE_EMOJI, CACHE_MANIFESTS } from '@/pwa/cache-names';
import type { OfflineItem, OfflineKind, OfflinePlan } from './offline-plan';

export interface CacheLike {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
}

export interface CacheStorageLike {
  open(name: string): Promise<CacheLike>;
  delete(name: string): Promise<boolean>;
}

export const CACHE_OF: Record<OfflineKind, string> = {
  content: CACHE_CONTENT,
  audio: CACHE_AUDIO,
  emoji: CACHE_EMOJI,
  manifest: CACHE_MANIFESTS,
};

export interface DownloadProgress {
  done: number;
  total: number;
  bytes: number;
}

export interface DownloadOptions {
  fetcher?: typeof fetch;
  signal?: AbortSignal;
  onProgress?: (progress: DownloadProgress) => void;
  concurrency?: number;
}

export type PlanState = 'none' | 'partial' | 'full';

export function defaultStorage(): CacheStorageLike | null {
  return typeof caches === 'undefined' ? null : caches;
}

export async function cachedUrls(
  storage: CacheStorageLike,
  items: readonly OfflineItem[],
): Promise<Set<string>> {
  const found = new Set<string>();
  const opened = new Map<string, CacheLike>();
  for (const item of items) {
    const name = CACHE_OF[item.kind];
    let cache = opened.get(name);
    if (!cache) {
      cache = await storage.open(name);
      opened.set(name, cache);
    }
    if (await cache.match(item.url)) found.add(item.url);
  }
  return found;
}

export async function planState(storage: CacheStorageLike, plan: OfflinePlan): Promise<PlanState> {
  const content = plan.items.filter((item) => item.kind !== 'manifest');
  if (content.length === 0) return 'none';
  const found = await cachedUrls(storage, content);
  if (found.size === 0) return 'none';
  return found.size === content.length ? 'full' : 'partial';
}

export async function downloadPlan(
  storage: CacheStorageLike,
  plan: OfflinePlan,
  options: DownloadOptions = {},
): Promise<{ failed: string[] }> {
  const fetcher = options.fetcher ?? fetch.bind(globalThis);
  const concurrency = options.concurrency ?? 4;
  const have = await cachedUrls(
    storage,
    plan.items.filter((item) => item.kind !== 'manifest'),
  );
  const queue = plan.items.filter((item) => !have.has(item.url));
  const failed: string[] = [];
  const progress: DownloadProgress = {
    done: plan.items.length - queue.length,
    total: plan.items.length,
    bytes: plan.items
      .filter((item) => have.has(item.url))
      .reduce((sum, item) => sum + item.bytes, 0),
  };
  options.onProgress?.({ ...progress });
  const caches = new Map<string, CacheLike>();

  const next = async (): Promise<void> => {
    for (;;) {
      if (options.signal?.aborted) return;
      const item = queue.shift();
      if (!item) return;
      try {
        const response = await fetcher(item.url, options.signal ? { signal: options.signal } : {});
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const name = CACHE_OF[item.kind];
        let cache = caches.get(name);
        if (!cache) {
          cache = await storage.open(name);
          caches.set(name, cache);
        }
        await cache.put(item.url, response);
        progress.bytes += item.bytes;
      } catch {
        if (options.signal?.aborted) return;
        failed.push(item.url);
      }
      progress.done += 1;
      options.onProgress?.({ ...progress });
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, next));
  if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  return { failed };
}

export async function removeCaches(
  storage: CacheStorageLike,
  kinds: readonly OfflineKind[],
): Promise<void> {
  for (const name of new Set(kinds.map((kind) => CACHE_OF[kind]))) await storage.delete(name);
}
