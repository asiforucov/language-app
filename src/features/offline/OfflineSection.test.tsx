import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFS, useUiStore } from '@/app/ui-store';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import type { PackManifest } from '@/audio/manifest';
import type { ContentManifest } from '@/data/content-types';
import { usePwaStore } from '@/pwa/pwa-store';
import { OfflineSection } from './OfflineSection';
import type { CacheStorageLike } from './offline-cache';
import type { BaseInput } from './offline-input';

const manifest: ContentManifest = {
  version: 'v1',
  chunks: {
    core: { file: 'core.a.json', bytes: 12_000 },
    'words.a1': { file: 'words.a1.b.json', bytes: 60_000 },
    'unit.u-a1-01': { file: 'unit.u-a1-01.c.json', bytes: 30_000 },
  },
};

const audio: PackManifest = {
  v: 1,
  model: 'test',
  clips: {},
  packs: [
    { id: 'u-a1-01.us', unit: 'u-a1-01', accent: 'us', file: 'u-a1-01.us.1.mp3', ms: 100_000 },
    { id: 'u-a1-01.uk', unit: 'u-a1-01', accent: 'uk', file: 'u-a1-01.uk.1.mp3', ms: 100_000 },
  ],
};

const input: BaseInput = {
  baseUrl: '/',
  manifest,
  audio,
  levels: [{ id: 'A1', unitIds: ['u-a1-01'] }],
  emoji: new Map(),
};

function fakeStorage(): CacheStorageLike & { count: () => number } {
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
    count: () => [...caches.values()].reduce((sum, store) => sum + store.size, 0),
  };
}

const okFetch = (() => Promise.resolve(new Response('body'))) as unknown as typeof fetch;

beforeEach(() => {
  useUiStore.setState({ ...DEFAULT_PREFS });
  usePwaStore.setState({
    needRefresh: false,
    offlineReady: false,
    update: null,
    installEvent: null,
    installed: false,
  });
  useToastStore.getState().clear();
});

function stubStorage(value: unknown) {
  Object.defineProperty(window.navigator, 'storage', { value, configurable: true });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window.navigator, 'storage');
});

function mount(props: Parameters<typeof OfflineSection>[0] = {}) {
  const user = userEvent.setup();
  const storage = fakeStorage();
  render(
    <TooltipProvider>
      <Toaster />
      <MemoryRouter>
        <OfflineSection
          storage={storage}
          loadInput={() => Promise.resolve(input)}
          fetcher={okFetch}
          {...props}
        />
      </MemoryRouter>
    </TooltipProvider>,
  );
  return { user, storage };
}

describe('the offline downloads', () => {
  it('lists the shared content and each level with a size and what is downloaded', async () => {
    mount();
    expect(await screen.findByText('Ümumi məzmun')).toBeInTheDocument();
    expect(await screen.findByText('Səviyyə A1')).toBeInTheDocument();
    const row = screen.getByText('Səviyyə A1').closest('li');
    if (!row) throw new Error('no row');
    expect(within(row).getByText('Təxminən 674 KB')).toBeInTheDocument();
    expect(within(row).getByText('Yüklənməyib')).toBeInTheDocument();
  });

  it('downloads a level, shows it as downloaded and keeps it in the caches', async () => {
    const { user, storage } = mount();
    const row = (await screen.findByText('Səviyyə A1')).closest('li');
    if (!row) throw new Error('no row');
    await user.click(within(row).getByRole('button', { name: 'Yüklə' }));
    expect(await screen.findByText('Yükləmə tamamlandı')).toBeInTheDocument();
    await waitFor(() => {
      expect(within(row).getByText('Yüklənib')).toBeInTheDocument();
    });
    expect(within(row).queryByRole('button', { name: 'Yüklə' })).not.toBeInTheDocument();
    expect(storage.count()).toBe(3);
  });

  it('shows the progress while it works and can be stopped', async () => {
    const pending: (() => void)[] = [];
    const slow = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
        pending.push(() => {
          resolve(new Response('x'));
        });
      })) as unknown as typeof fetch;
    const { user } = mount({ fetcher: slow });
    const row = (await screen.findByText('Səviyyə A1')).closest('li');
    if (!row) throw new Error('no row');
    await user.click(within(row).getByRole('button', { name: 'Yüklə' }));
    expect(await within(row).findByRole('progressbar', { name: 'Səviyyə A1' })).toBeInTheDocument();
    expect(within(row).getByText(/^0 \/ 3 fayl$/)).toBeInTheDocument();
    expect(
      within(screen.getByText('Ümumi məzmun').closest('li') as HTMLElement).getByRole('button', {
        name: 'Yüklə',
      }),
    ).toBeDisabled();
    act(() => {
      pending.shift()?.();
    });
    await user.click(within(row).getByRole('button', { name: 'Dayandır' }));
    expect(await screen.findByText('Yükləmə dayandırıldı')).toBeInTheDocument();
    await waitFor(() => {
      expect(within(row).getByText('Qismən yüklənib')).toBeInTheDocument();
    });
    expect(within(row).getByRole('button', { name: 'Tamamla' })).toBeInTheDocument();
  });

  it('warns about the files that did not come', async () => {
    const failing = ((url: string) =>
      Promise.resolve(
        url.endsWith('.mp3') ? new Response('no', { status: 500 }) : new Response('ok'),
      )) as unknown as typeof fetch;
    const { user } = mount({ fetcher: failing });
    const row = (await screen.findByText('Səviyyə A1')).closest('li');
    if (!row) throw new Error('no row');
    await user.click(within(row).getByRole('button', { name: 'Yüklə' }));
    expect(
      await screen.findByText('1 fayl yüklənmədi. Bir az sonra yenidən cəhd et.'),
    ).toBeInTheDocument();
  });

  it('adds the second accent when asked', async () => {
    const { user } = mount();
    const row = (await screen.findByText('Səviyyə A1')).closest('li');
    if (!row) throw new Error('no row');
    expect(within(row).getByText('Təxminən 674 KB')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Hər iki aksent' }));
    await waitFor(() => {
      expect(within(row).getByText('Təxminən 1,2 MB')).toBeInTheDocument();
    });
  });

  it('removes everything that was downloaded after a confirmation', async () => {
    const { user, storage } = mount();
    const row = (await screen.findByText('Səviyyə A1')).closest('li');
    if (!row) throw new Error('no row');
    await user.click(within(row).getByRole('button', { name: 'Yüklə' }));
    await waitFor(() => {
      expect(within(row).getByText('Yüklənib')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Faylları sil' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Faylları sil' }));
    expect(await screen.findByText('Yüklənmiş fayllar silindi')).toBeInTheDocument();
    await waitFor(() => {
      expect(within(row).getByText('Yüklənməyib')).toBeInTheDocument();
    });
    expect(storage.count()).toBe(0);
  });

  it('says so when the browser has no cache storage', async () => {
    mount({ storage: null });
    expect(await screen.findByText('Bu brauzer oflayn yükləməni dəstəkləmir.')).toBeInTheDocument();
  });

  it('shows an error when the list cannot be made', async () => {
    mount({ loadInput: () => Promise.reject(new Error('no')) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Yükləmə siyahısı hazırlanmadı');
  });
});

describe('the install, update and storage rows', () => {
  it('offers the install prompt when the browser gave one', async () => {
    const prompt = vi.fn(() => Promise.resolve());
    usePwaStore.setState({
      installEvent: Object.assign(new Event('beforeinstallprompt'), {
        prompt,
        userChoice: Promise.resolve({ outcome: 'accepted' as const }),
      }),
    });
    const { user } = mount();
    await user.click(await screen.findByRole('button', { name: 'Quraşdır' }));
    expect(prompt).toHaveBeenCalledOnce();
  });

  it('shows the iPhone steps', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    );
    mount();
    expect(await screen.findByText(/Safari-də «Paylaş» düyməsinə bas/)).toBeInTheDocument();
  });

  it('shows the generic hint on other browsers', async () => {
    mount();
    expect(await screen.findByText(/«Quraşdır» və ya «Ana ekrana əlavə et»/)).toBeInTheDocument();
  });

  it('tells an installed app so', async () => {
    usePwaStore.setState({ installed: true });
    mount();
    expect(await screen.findByText('Tətbiq quraşdırılıb.')).toBeInTheDocument();
  });

  it('offers the update when one is waiting', async () => {
    const update = vi.fn(() => Promise.resolve());
    usePwaStore.setState({ needRefresh: true, update });
    const { user } = mount();
    expect(await screen.findByText('Yeni versiya hazırdır.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'İndi yenilə' }));
    expect(update).toHaveBeenCalledOnce();
  });

  it('shows how much storage is used and asks to protect it', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    stubStorage({
      estimate: () => Promise.resolve({ usage: 25 * 1024 * 1024, quota: 2 * 1024 * 1024 * 1024 }),
      persisted: () => Promise.resolve(false),
      persist,
    });
    const { user } = mount();
    expect(
      await screen.findByText('Tətbiq 25,0 MB yer tutur. Brauzerin ayırdığı yer: 2,0 GB.'),
    ).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'İcazə istə' }));
    expect(persist).toHaveBeenCalledOnce();
  });

  it('explains a refused protection request', async () => {
    stubStorage({
      estimate: () => Promise.resolve({ usage: 1024, quota: 1024 * 1024 }),
      persisted: () => Promise.resolve(false),
      persist: () => Promise.resolve(false),
    });
    const { user } = mount();
    await user.click(await screen.findByRole('button', { name: 'İcazə istə' }));
    expect(await screen.findByText(/Brauzer bu dəfə icazə vermədi/)).toBeInTheDocument();
  });

  it('says the data is protected once the browser agreed', async () => {
    stubStorage({
      estimate: () => Promise.resolve({ usage: 1024, quota: 1024 * 1024 }),
      persisted: () => Promise.resolve(true),
      persist: () => Promise.resolve(true),
    });
    mount();
    expect(await screen.findByText('Məlumatların qorunur.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'İcazə istə' })).not.toBeInTheDocument();
  });
});
