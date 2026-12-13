import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/data/settings';
import { BackupReminderBanner, SNOOZE_KEY } from './BackupReminderBanner';

let opened: OpenedDatabase;
let counter = 0;

async function startedDaysAgo(days: number) {
  await opened.db.profile.put({
    id: 'me',
    createdAt: new Date(Date.now() - days * 86_400_000).toISOString(),
    startLevel: 'A1',
    goals: [],
    interests: [],
    dailyMinutes: 60,
    onboardingDone: true,
  });
}

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`banner-${counter}`);
  window.sessionStorage.removeItem(SNOOZE_KEY);
  useSettingsStore.setState({ values: DEFAULT_SETTINGS, ready: false });
  await useSettingsStore.getState().init(opened.db);
});

afterEach(() => {
  window.sessionStorage.removeItem(SNOOZE_KEY);
  vi.restoreAllMocks();
});

function mount() {
  const user = userEvent.setup();
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <Toaster />
        <BackupReminderBanner />
      </TooltipProvider>
    </DbProvider>,
  );
  return user;
}

describe('the backup reminder banner', () => {
  it('stays away for a learner who started recently', async () => {
    await startedDaysAgo(3);
    mount();
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Ehtiyat nüsxə' })).not.toBeInTheDocument();
    });
  });

  it('asks a learner who never backed up after two weeks', async () => {
    await startedDaysAgo(20);
    mount();
    expect(
      await screen.findByText(
        'Hələ ehtiyat nüsxə almamısan. İrəliləyişin itməsin deyə indi yüklə.',
      ),
    ).toBeInTheDocument();
  });

  it('says how long ago the last backup was', async () => {
    await startedDaysAgo(90);
    await useSettingsStore
      .getState()
      .set('lastBackupAt', new Date(Date.now() - 20 * 86_400_000).toISOString());
    mount();
    expect(await screen.findByText(/Son ehtiyat nüsxə 20 gün əvvəl alınıb/)).toBeInTheDocument();
  });

  it('follows the number of days the learner chose', async () => {
    await startedDaysAgo(20);
    await useSettingsStore.getState().set('backupReminderDays', 30);
    mount();
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Ehtiyat nüsxə' })).not.toBeInTheDocument();
    });
  });

  it('hides for the rest of the session when told "later"', async () => {
    await startedDaysAgo(20);
    const user = mount();
    await user.click(await screen.findByRole('button', { name: 'Sonra' }));
    expect(screen.queryByRole('region', { name: 'Ehtiyat nüsxə' })).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem(SNOOZE_KEY)).toBe('1');
  });

  it('downloads the backup and goes away', async () => {
    await startedDaysAgo(20);
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    const clicks: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      clicks.push(this.download);
    });
    const user = mount();
    await user.click(await screen.findByRole('button', { name: 'Ehtiyat nüsxəni yüklə' }));
    await waitFor(() => {
      expect(clicks).toHaveLength(1);
    });
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Ehtiyat nüsxə' })).not.toBeInTheDocument();
    });
  });
});
