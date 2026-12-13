import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HqController } from '@/audio/hq/hq-controller';
import { useHqStore } from '@/audio/hq/hq-store';
import { Toaster } from '@/components/ui/Toast';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/data/settings';
import { HqVoiceBlock } from './HqVoiceBlock';

function fakeController() {
  const download = vi.fn(() => {
    useHqStore.setState({ status: 'ready' });
    return Promise.resolve();
  });
  const cancel = vi.fn();
  const remove = vi.fn(() => {
    useHqStore.setState({ status: 'idle' });
    return Promise.resolve();
  });
  const controller: HqController = {
    ready: () => useHqStore.getState().status === 'ready',
    status: () => useHqStore.getState().status,
    download: () => download(),
    cancel: () => {
      cancel();
    },
    remove: () => remove(),
    play: () => Promise.resolve(),
    stop: () => undefined,
  };
  return { controller, download, cancel, remove };
}

function setStatus(patch: Partial<ReturnType<typeof useHqStore.getState>>) {
  act(() => {
    useHqStore.setState(patch);
  });
}

beforeEach(() => {
  useHqStore.setState({ status: 'idle', loaded: 0, total: 0, message: null });
  useSettingsStore.setState({ values: { ...DEFAULT_SETTINGS }, ready: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function mount(controller: HqController, supported = true) {
  const user = userEvent.setup();
  render(
    <>
      <Toaster />
      <HqVoiceBlock controller={controller} supported={supported} />
    </>,
  );
  return user;
}

describe('the high-quality voice block', () => {
  it('explains the size and offers the download', async () => {
    const { controller, download } = fakeController();
    const user = mount(controller);
    expect(screen.getByText(/təxminən 100 MB yüklənir/)).toBeInTheDocument();
    expect(screen.getByText('Yüklənməyib')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Yüklə' }));
    expect(download).toHaveBeenCalledOnce();
  });

  it('switches to the new voice and says so when the download finishes', async () => {
    const { controller } = fakeController();
    const user = mount(controller);
    await user.click(screen.getByRole('button', { name: 'Yüklə' }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.audioSource).toBe('hq');
    });
    expect((await screen.findAllByText('Yüksək keyfiyyətli səs hazırdır')).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText('Hazırdır')).toBeInTheDocument();
  });

  it('keeps the current source when the download does not finish', async () => {
    const { controller, download } = fakeController();
    download.mockImplementation(() => {
      useHqStore.setState({ status: 'error', message: 'offline' });
      return Promise.resolve();
    });
    const user = mount(controller);
    await user.click(screen.getByRole('button', { name: 'Yüklə' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Səs yüklənmədi');
    expect(useSettingsStore.getState().values.audioSource).toBe('packs');
    expect(screen.getByRole('button', { name: 'Yenidən yüklə' })).toBeInTheDocument();
  });

  it('shows the progress in bytes and lets the learner stop', async () => {
    const { controller, cancel } = fakeController();
    const user = mount(controller);
    setStatus({ status: 'downloading', loaded: 0, total: 0 });
    expect(screen.getByText('Yükləmə başlayır')).toBeInTheDocument();
    setStatus({ loaded: 4096, total: 4096 });
    expect(screen.getByText('Yüklənir: 4 KB / 88,1 MB')).toBeInTheDocument();
    setStatus({ loaded: 40 * 1024 * 1024, total: 90 * 1024 * 1024 });
    expect(screen.getByText('Yüklənir: 40,0 MB / 90,0 MB')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Yüksək keyfiyyətli səs' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dayandır' }));
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('asks before it removes the voice and goes back to the recordings', async () => {
    const { controller, remove } = fakeController();
    useHqStore.setState({ status: 'ready' });
    useSettingsStore.setState({ values: { ...DEFAULT_SETTINGS, audioSource: 'hq' } });
    const user = mount(controller);
    await user.click(screen.getByRole('button', { name: 'Səsi sil' }));
    expect(await screen.findByText('Yüksək keyfiyyətli səs silinsin?')).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
    await user.click(screen.getAllByRole('button', { name: 'Səsi sil' }).at(-1) as HTMLElement);
    await waitFor(() => {
      expect(remove).toHaveBeenCalledOnce();
    });
    await waitFor(() => {
      expect(useSettingsStore.getState().values.audioSource).toBe('packs');
    });
    expect((await screen.findAllByText('Yüksək keyfiyyətli səs silindi')).length).toBeGreaterThan(
      0,
    );
  });

  it('leaves the voice alone when the learner cancels the removal', async () => {
    const { controller, remove } = fakeController();
    useHqStore.setState({ status: 'ready' });
    const user = mount(controller);
    await user.click(screen.getByRole('button', { name: 'Səsi sil' }));
    await user.click(await screen.findByRole('button', { name: 'İmtina et' }));
    expect(remove).not.toHaveBeenCalled();
  });

  it('says plainly that the browser cannot do it and offers no button', () => {
    mount(fakeController().controller, false);
    expect(screen.getByText(/Bu brauzer yüksək keyfiyyətli səsi dəstəkləmir/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yüklə' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Səsi sil' })).not.toBeInTheDocument();
  });
});
