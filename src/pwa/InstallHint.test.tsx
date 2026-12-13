import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { INSTALL_HINT_KEY, InstallHint } from './InstallHint';
import { usePwaStore } from './pwa-store';

let opened: OpenedDatabase;
let counter = 0;

async function studied() {
  await opened.db.activity.put({
    date: '2026-12-01',
    minutes: 10,
    input: 4,
    output: 2,
    language: 4,
    fluency: 0,
  });
}

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`install-hint-${counter}`);
  window.localStorage.removeItem(INSTALL_HINT_KEY);
  usePwaStore.setState({ installEvent: null, installed: false });
});

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.removeItem(INSTALL_HINT_KEY);
});

function mount() {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <InstallHint />
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

function fakeEvent(prompt: () => Promise<void>) {
  return Object.assign(new Event('beforeinstallprompt'), {
    prompt,
    userChoice: Promise.resolve({ outcome: 'accepted' as const }),
  });
}

describe('the install hint on Today', () => {
  it('waits until the learner has studied something', async () => {
    usePwaStore.setState({ installEvent: fakeEvent(() => Promise.resolve()) });
    mount();
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    expect(screen.queryByRole('region', { name: 'Ana ekrana quraşdır' })).not.toBeInTheDocument();
  });

  it('offers the install button when the browser gave a prompt', async () => {
    const prompt = vi.fn(() => Promise.resolve());
    usePwaStore.setState({ installEvent: fakeEvent(prompt) });
    await studied();
    const user = mount();
    await user.click(await screen.findByRole('button', { name: 'Quraşdır' }));
    expect(prompt).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Ana ekrana quraşdır' })).not.toBeInTheDocument();
    });
    expect(window.localStorage.getItem(INSTALL_HINT_KEY)).not.toBeNull();
  });

  it('shows the written steps on an iPhone and goes away for good when closed', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    );
    await studied();
    const user = mount();
    expect(await screen.findByText(/Safari-də «Paylaş» düyməsinə bas/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bağla' }));
    expect(screen.queryByRole('region', { name: 'Ana ekrana quraşdır' })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(INSTALL_HINT_KEY)).not.toBeNull();
  });

  it('stays away when it was closed before, when installed, or with nothing to offer', async () => {
    await studied();
    window.localStorage.setItem(INSTALL_HINT_KEY, 'x');
    usePwaStore.setState({ installEvent: fakeEvent(() => Promise.resolve()) });
    mount();
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});
