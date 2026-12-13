import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { isIos, isStandalone, usePwaStore } from './pwa-store';
import { registerPwa } from './register';
import { readStorage, requestPersistence } from './storage';
import { useUpdateToast } from './useUpdateToast';

const sw = vi.hoisted(() => ({
  options: null as null | {
    onNeedRefresh: () => void;
    onOfflineReady: () => void;
  },
  update: vi.fn((reload?: boolean) => Promise.resolve(void reload)),
}));

vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: { onNeedRefresh: () => void; onOfflineReady: () => void }) => {
    sw.options = options;
    return sw.update;
  },
}));

function reset() {
  usePwaStore.setState({
    needRefresh: false,
    offlineReady: false,
    update: null,
    installEvent: null,
    installed: false,
  });
  useToastStore.getState().clear();
}

beforeEach(() => {
  reset();
  sw.options = null;
  sw.update.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(window.navigator, 'storage');
  Reflect.deleteProperty(window.navigator, 'serviceWorker');
  Reflect.deleteProperty(window.navigator, 'maxTouchPoints');
});

function Host() {
  useUpdateToast();
  return null;
}

describe('the update toast', () => {
  function mount() {
    return render(
      <TooltipProvider>
        <Toaster />
        <Host />
      </TooltipProvider>,
    );
  }

  it('waits quietly until an update is ready, then offers it', async () => {
    const update = vi.fn(() => Promise.resolve());
    mount();
    expect(screen.queryByText('Yeni versiya hazırdır.')).not.toBeInTheDocument();
    act(() => {
      usePwaStore.getState().markNeedRefresh(update);
    });
    expect(await screen.findByText('Yeni versiya hazırdır.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Yenilə' }));
    expect(update).toHaveBeenCalledOnce();
  });

  it('takes the toast away when the layout goes', () => {
    const { unmount } = mount();
    act(() => {
      usePwaStore.getState().markNeedRefresh(() => Promise.resolve());
    });
    expect(useToastStore.getState().items).toHaveLength(1);
    unmount();
    expect(useToastStore.getState().items).toHaveLength(0);
  });
});

describe('registering the service worker', () => {
  it('stores the update callback and the offline flag', async () => {
    Object.defineProperty(window.navigator, 'serviceWorker', { value: {}, configurable: true });
    await registerPwa();
    act(() => {
      sw.options?.onNeedRefresh();
      sw.options?.onOfflineReady();
    });
    expect(usePwaStore.getState().needRefresh).toBe(true);
    expect(usePwaStore.getState().offlineReady).toBe(true);
    await usePwaStore.getState().update?.();
    expect(sw.update).toHaveBeenCalledWith(true);
  });

  it('keeps the install prompt for later and notes an installation', async () => {
    await registerPwa();
    const event = new Event('beforeinstallprompt', { cancelable: true });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(usePwaStore.getState().installEvent).toBe(event);
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(usePwaStore.getState().installed).toBe(true);
    expect(usePwaStore.getState().installEvent).toBeNull();
  });
});

describe('what kind of device this is', () => {
  it('knows a phone and an iPad that pretends to be a Mac', () => {
    const agent = vi.spyOn(window.navigator, 'userAgent', 'get');
    agent.mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)');
    expect(isIos()).toBe(true);
    agent.mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)');
    Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 5, configurable: true });
    expect(isIos()).toBe(true);
    Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 0, configurable: true });
    expect(isIos()).toBe(false);
  });

  it('knows an installed app from a tab', () => {
    expect(isStandalone()).toBe(false);
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) => ({ matches: query.includes('standalone') }) as MediaQueryList,
    );
    expect(isStandalone()).toBe(true);
  });
});

describe('storage', () => {
  it('reports nothing when the browser has no storage manager', async () => {
    expect(await readStorage()).toEqual({ usage: null, quota: null, persisted: null });
    expect(await requestPersistence()).toBe(false);
  });

  it('reads the estimate and asks for persistence', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    Object.defineProperty(window.navigator, 'storage', {
      configurable: true,
      value: {
        estimate: () => Promise.resolve({ usage: 5, quota: 50 }),
        persisted: () => Promise.resolve(false),
        persist,
      },
    });
    expect(await readStorage()).toEqual({ usage: 5, quota: 50, persisted: false });
    expect(await requestPersistence()).toBe(true);
  });
});
