import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, useToastStore } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/data/settings';
import { localDateKey } from '@/engine/dates';
import { localTimeZone } from '@/lib/time-zone';
import { RemindersSection } from '../settings/RemindersSection';
import { markShown, readShown, reminderDue, SHOWN_KEY } from './reminder-clock';
import { useReminder } from './useReminder';

describe('when a reminder is due', () => {
  const at = (hours: number, minutes: number) => new Date(2026, 11, 1, hours, minutes);

  it('is due from the chosen time for an hour, once a day', () => {
    expect(reminderDue(at(19, 59), '20:00', null, '2026-12-01')).toBe(false);
    expect(reminderDue(at(20, 0), '20:00', null, '2026-12-01')).toBe(true);
    expect(reminderDue(at(20, 59), '20:00', null, '2026-12-01')).toBe(true);
    expect(reminderDue(at(21, 0), '20:00', null, '2026-12-01')).toBe(false);
    expect(reminderDue(at(20, 30), '20:00', '2026-12-01', '2026-12-01')).toBe(false);
    expect(reminderDue(at(20, 30), '20:00', '2026-11-30', '2026-12-01')).toBe(true);
  });

  it('is never due without a chosen time', () => {
    expect(reminderDue(at(20, 30), null, null, '2026-12-01')).toBe(false);
  });

  it('remembers the day it was shown', () => {
    window.localStorage.removeItem(SHOWN_KEY);
    expect(readShown()).toBeNull();
    markShown('2026-12-01');
    expect(readShown()).toBe('2026-12-01');
    window.localStorage.removeItem(SHOWN_KEY);
  });
});

let opened: OpenedDatabase;
let counter = 0;

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`reminders-${counter}`);
  window.localStorage.removeItem(SHOWN_KEY);
  useToastStore.getState().clear();
  useSettingsStore.setState({ values: DEFAULT_SETTINGS, ready: true });
  await useSettingsStore.getState().init(opened.db);
});

afterEach(() => {
  vi.useRealTimers();
  window.localStorage.removeItem(SHOWN_KEY);
});

function Probe() {
  useReminder();
  return null;
}

function mountProbe() {
  render(
    <DbProvider value={opened}>
      <TooltipProvider>
        <Toaster />
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<Probe />} />
            <Route path="/today" element={<p>today page</p>} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </DbProvider>,
  );
}

async function setReminder(time: string | null) {
  await act(async () => {
    await useSettingsStore.getState().set('reminderTime', time);
  });
}

describe('the in-app reminder', () => {
  it('shows a gentle toast at the reminder time and does not repeat it that day', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026, 11, 1, 20, 5) });
    mountProbe();
    await setReminder('20:00');
    expect(await screen.findByText('Günün missiyası səni gözləyir.')).toBeInTheDocument();
    expect(readShown()).toBe(localDateKey(new Date(2026, 11, 1, 20, 5), localTimeZone()));
    act(() => {
      useToastStore.getState().clear();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(screen.queryByText('Günün missiyası səni gözləyir.')).not.toBeInTheDocument();
  });

  it('opens today from the toast', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026, 11, 1, 20, 5) });
    mountProbe();
    await setReminder('20:00');
    await screen.findByText('Günün missiyası səni gözləyir.');
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole('button', { name: 'Başla' }));
    expect(await screen.findByText('today page')).toBeInTheDocument();
  });

  it('stays quiet when the learner already studied today', async () => {
    const now = new Date(2026, 11, 1, 20, 5);
    vi.useFakeTimers({ shouldAdvanceTime: true, now });
    await opened.db.activity.put({
      date: localDateKey(now, localTimeZone()),
      minutes: 12,
      input: 6,
      output: 2,
      language: 4,
      fluency: 0,
    });
    mountProbe();
    await setReminder('20:00');
    await waitFor(() => {
      expect(readShown()).not.toBeNull();
    });
    expect(screen.queryByText('Günün missiyası səni gözləyir.')).not.toBeInTheDocument();
  });

  it('stays quiet outside the hour after the chosen time or with no time', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026, 11, 1, 22, 30) });
    mountProbe();
    await setReminder('20:00');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(screen.queryByText('Günün missiyası səni gözləyir.')).not.toBeInTheDocument();
    await setReminder(null);
    expect(readShown()).toBeNull();
  });
});

describe('the reminders section', () => {
  function mountSection() {
    const user = userEvent.setup();
    render(
      <DbProvider value={opened}>
        <TooltipProvider>
          <Toaster />
          <MemoryRouter>
            <RemindersSection />
          </MemoryRouter>
        </TooltipProvider>
      </DbProvider>,
    );
    return user;
  }

  it('turns the reminder on with a default time and off again', async () => {
    const user = mountSection();
    const toggle = await screen.findByRole('switch', { name: /Gündəlik xatırlatma/ });
    expect(toggle).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Təqvim faylını yüklə' })).toBeDisabled();
    await user.click(toggle);
    await waitFor(() => {
      expect(useSettingsStore.getState().values.reminderTime).toBe('20:00');
    });
    expect(await screen.findByLabelText('Saat', { selector: 'input' })).toHaveValue('20:00');
    await user.click(screen.getByRole('switch', { name: /Gündəlik xatırlatma/ }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.reminderTime).toBeNull();
    });
    await user.click(screen.getByRole('switch', { name: /Gündəlik xatırlatma/ }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.reminderTime).toBe('20:00');
    });
  });

  it('changes the time', async () => {
    useSettingsStore.setState({ values: { ...DEFAULT_SETTINGS, reminderTime: '20:00' } });
    const user = mountSection();
    const time = await screen.findByLabelText('Saat', { selector: 'input' });
    await user.clear(time);
    await user.type(time, '07:45');
    await waitFor(() => {
      expect(useSettingsStore.getState().values.reminderTime).toBe('07:45');
    });
  });

  it('downloads a calendar file with a daily event at that time', async () => {
    useSettingsStore.setState({ values: { ...DEFAULT_SETTINGS, reminderTime: '08:15' } });
    const blobs: Blob[] = [];
    const names: string[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:ics';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    {
      const user = mountSection();
      await user.click(await screen.findByRole('button', { name: 'Təqvim faylını yüklə' }));
      expect(names).toEqual(['narenglish-reminder.ics']);
      const text = (await blobs[0]?.text()) ?? '';
      expect(text).toContain('RRULE:FREQ=DAILY');
      expect(text).toMatch(/DTSTART:\d{8}T081500/);
      expect(text).toContain('SUMMARY:NarEnglish: günün missiyası');
      expect(await screen.findByText('Fayl yükləndi: narenglish-reminder.ics')).toBeInTheDocument();
    }
  });

  it('asks the browser for permission to notify and shows the answer', async () => {
    const request = vi.fn(() => Promise.resolve('granted' as NotificationPermission));
    vi.stubGlobal(
      'Notification',
      Object.assign(vi.fn(), { permission: 'default', requestPermission: request }),
    );
    const user = mountSection();
    await user.click(await screen.findByRole('button', { name: 'Bildirişlərə icazə ver' }));
    expect(request).toHaveBeenCalledOnce();
    expect(await screen.findByText('Bildirişlərə icazə verilib')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('explains a blocked or missing notification support', async () => {
    vi.stubGlobal('Notification', Object.assign(vi.fn(), { permission: 'denied' }));
    const { unmount } = render(
      <DbProvider value={opened}>
        <MemoryRouter>
          <RemindersSection />
        </MemoryRouter>
      </DbProvider>,
    );
    expect(await screen.findByText(/Brauzer bildirişləri bloklayıb/)).toBeInTheDocument();
    unmount();
    vi.unstubAllGlobals();
    vi.stubGlobal('Notification', undefined);
    render(
      <DbProvider value={opened}>
        <MemoryRouter>
          <RemindersSection />
        </MemoryRouter>
      </DbProvider>,
    );
    expect(await screen.findByText('Bu brauzer bildirişləri dəstəkləmir.')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
