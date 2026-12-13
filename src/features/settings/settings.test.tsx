import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutHost, useShortcutStore } from '@/app/shortcuts';
import { useShellStore } from '@/app/shell-store';
import { DEFAULT_PREFS, useUiStore } from '@/app/ui-store';
import { AudioProvider, createRecordingPlayer } from '@/audio/context';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { exportBackup, serializeBackup, takeSnapshot } from '@/data/backup';
import { openDatabase, type OpenedDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import type { Profile } from '@/data/schemas';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/data/settings';
import { seedDatabase } from '@/data/test-rows';
import { createItemCards } from '@/engine/srs';
import { Component as Settings } from './settings.route';
import { DataSection } from './DataSection';

vi.mock('@/data/content-loader', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown> & { content: object }>();
  const { stubContent } = await import('@/test/content-stub');
  return { ...actual, content: stubContent() };
});

let opened: OpenedDatabase;
let counter = 0;
let player: ReturnType<typeof createRecordingPlayer>;
const NOW = new Date('2026-12-01T12:00:00.000Z');

beforeEach(async () => {
  counter += 1;
  opened = await openDatabase(`settings-${counter}`);
  player = createRecordingPlayer();
  useUiStore.setState({ ...DEFAULT_PREFS });
  useShellStore.setState({ level: 'A0' });
  useSettingsStore.setState({ values: DEFAULT_SETTINGS, ready: true });
  await useSettingsStore.getState().init(opened.db);
});

afterEach(() => {
  useShortcutStore.getState().setHelpOpen(false);
});

function wrap(children: React.ReactNode, path = '/settings') {
  return (
    <DbProvider value={opened}>
      <AudioProvider player={player}>
        <TooltipProvider>
          <ShortcutHost />
          <Toaster />
          <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
        </TooltipProvider>
      </AudioProvider>
    </DbProvider>
  );
}

function mount(path = '/settings') {
  const user = userEvent.setup();
  render(
    wrap(
      <Routes>
        <Route path="/settings/:section?" element={<Settings />} />
        <Route path="*" element={<p>elsewhere</p>} />
      </Routes>,
      path,
    ),
  );
  return user;
}

describe('the settings page', () => {
  it('lists the sections and opens the learning section first', async () => {
    mount();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Parametrlər' }),
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Parametr bölmələri' });
    for (const name of [
      'Öyrənmə',
      'Səs',
      'Görünüş',
      'Xatırlatmalar',
      'Məlumatlar',
      'Oflayn və yaddaş',
      'Haqqında',
    ]) {
      expect(within(nav).getByRole('link', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { level: 2, name: 'Öyrənmə' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /^Öyrənmə/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('opens the section named in the address and sends an unknown one back', async () => {
    mount('/settings/sound');
    expect(await screen.findByRole('heading', { level: 2, name: 'Səs' })).toBeInTheDocument();
  });

  it('returns to the list for an unknown section', async () => {
    mount('/settings/nothing');
    expect(await screen.findByRole('heading', { level: 2, name: 'Öyrənmə' })).toBeInTheDocument();
  });
});

describe('the learning settings', () => {
  it('saves the daily goal as a target and keeps the profile in step', async () => {
    await opened.db.profile.put({
      id: 'me',
      createdAt: NOW.toISOString(),
      startLevel: 'A1',
      goals: [],
      interests: [],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    const user = mount('/settings/learning');
    expect(await screen.findByText(/Bu hədəfdir, limit deyil/)).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Gündəlik hədəf' }));
    await user.click(await screen.findByRole('option', { name: '90 dəqiqə' }));
    await waitFor(async () => {
      expect((await opened.db.settings.get('dailyMinutes'))?.value).toBe(90);
      expect((await opened.db.profile.get('me'))?.dailyMinutes).toBe(90);
    });
    expect(useSettingsStore.getState().values.dailyMinutes).toBe(90);
  });

  it('lets new cards follow the level or fixes their number', async () => {
    const user = mount('/settings/learning');
    await user.click(await screen.findByRole('combobox', { name: 'Yeni kartlar' }));
    await user.click(await screen.findByRole('option', { name: '15 kart' }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.newCardsPerBatch).toBe(15);
    });
    await user.click(screen.getByRole('combobox', { name: 'Yeni kartlar' }));
    await user.click(await screen.findByRole('option', { name: 'Avtomatik' }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.newCardsPerBatch).toBe('auto');
    });
  });

  it('shows a value that is not on the list instead of an empty box', async () => {
    useSettingsStore.setState({ values: { ...DEFAULT_SETTINGS, dailyMinutes: 75 } });
    mount('/settings/learning');
    expect(await screen.findByRole('combobox', { name: 'Gündəlik hədəf' })).toHaveTextContent(
      '75 dəqiqə',
    );
  });

  it('saves the respelling choice and the evening time', async () => {
    const user = mount('/settings/learning');
    await user.click(await screen.findByRole('radio', { name: 'Həmişə' }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.respell).toBe('always');
    });
    const time = screen.getByLabelText('Axşam rejimi', { selector: 'input' });
    await user.clear(time);
    await user.type(time, '21:30');
    await waitFor(() => {
      expect(useSettingsStore.getState().values.eveningTime).toBe('21:30');
    });
  });

  it('has no light day until one is chosen, saves the weekday and can switch it off again', async () => {
    const user = mount('/settings/learning');
    const select = await screen.findByRole('combobox', { name: 'Yüngül gün' });
    expect(select).toHaveTextContent('Yoxdur');
    expect(useSettingsStore.getState().values.restWeekday).toBeNull();
    await user.click(select);
    await user.click(await screen.findByRole('option', { name: 'Şənbə' }));
    await waitFor(async () => {
      expect(useSettingsStore.getState().values.restWeekday).toBe(6);
      expect((await opened.db.settings.get('restWeekday'))?.value).toBe(6);
    });
    expect(screen.getByRole('combobox', { name: 'Yüngül gün' })).toHaveTextContent('Şənbə');
    await user.click(screen.getByRole('combobox', { name: 'Yüngül gün' }));
    await user.click(await screen.findByRole('option', { name: 'Yoxdur' }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.restWeekday).toBeNull();
    });
  });

  it('turns the pomodoro mode on and off', async () => {
    const user = mount('/settings/learning');
    const toggle = await screen.findByRole('switch', { name: /Pomodoro rejimi/ });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    await waitFor(() => {
      expect(useSettingsStore.getState().values.pomodoro).toBe(true);
    });
    await user.click(toggle);
    await waitFor(() => {
      expect(useSettingsStore.getState().values.pomodoro).toBe(false);
    });
  });

  it('edits the name once the field is left', async () => {
    await opened.db.profile.put({
      id: 'me',
      createdAt: NOW.toISOString(),
      name: 'Kamran',
      startLevel: 'A1',
      goals: [],
      interests: [],
      dailyMinutes: 60,
      onboardingDone: true,
    });
    const user = mount('/settings/learning');
    const field = await screen.findByLabelText('Adın', { selector: 'input' });
    await waitFor(() => {
      expect(field).toHaveValue('Kamran');
    });
    await user.clear(field);
    await user.type(field, 'Aysel');
    await user.tab();
    await waitFor(async () => {
      expect((await opened.db.profile.get('me'))?.name).toBe('Aysel');
    });
  });
});

describe('the level, goals and interests settings', () => {
  const profile = (patch: Partial<Profile> = {}): Profile => ({
    id: 'me',
    createdAt: NOW.toISOString(),
    startLevel: 'A1',
    goals: ['speaking'],
    interests: ['music'],
    dailyMinutes: 60,
    onboardingDone: true,
    ...patch,
  });

  it('shows the level, when it was last checked and that a new check deletes nothing', async () => {
    useShellStore.setState({ level: 'A1' });
    await opened.db.profile.put(
      profile({ levelCheck: { at: '2026-12-03T09:00:00.000Z', level: 'A2' } }),
    );
    mount('/settings/learning');
    const row = await screen.findByRole('group', { name: 'Səviyyən: A1' });
    await waitFor(() => {
      expect(row).toHaveTextContent('Son yoxlama: 3 dekabr 2026, nəticə A2.');
    });
    expect(row).toHaveTextContent('Yoxlama heç nəyi silmir');
    expect(within(row).getByRole('link', { name: 'Səviyyəni yenidən yoxla' })).toHaveAttribute(
      'href',
      '/level-check',
    );
  });

  it('says so when the level was never checked and opens the check from the button', async () => {
    await opened.db.profile.put(profile());
    const user = mount('/settings/learning');
    const row = await screen.findByRole('group', { name: /^Səviyyən:/ });
    await waitFor(() => {
      expect(row).toHaveTextContent('Səviyyəni hələ yoxlamamısan.');
    });
    await user.click(within(row).getByRole('link', { name: 'Səviyyəni yoxla' }));
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
  });

  it('saves the goals and the interests as soon as a chip is pressed', async () => {
    await opened.db.profile.put(profile());
    const user = mount('/settings/learning');
    const goals = await screen.findByRole('group', { name: 'Məqsədlərin' });
    const interests = screen.getByRole('group', { name: 'Maraqların' });
    await waitFor(() => {
      expect(within(goals).getByRole('button', { name: 'Danışmaq' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
    expect(within(interests).getByRole('button', { name: 'Musiqi' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(goals).getByRole('button', { name: 'Təhsil' }));
    await user.click(within(interests).getByRole('button', { name: 'Biznes' }));
    await user.click(within(interests).getByRole('button', { name: 'Musiqi' }));
    await waitFor(async () => {
      const saved = await opened.db.profile.get('me');
      expect(saved?.goals).toEqual(['speaking', 'study']);
      expect(saved?.interests).toEqual(['business']);
    });
    expect(within(interests).getByRole('button', { name: 'Musiqi' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(await opened.db.profile.get('me')).toMatchObject({ startLevel: 'A1', dailyMinutes: 60 });
  });

  it('puts the chip back and says so when the choice could not be saved', async () => {
    await opened.db.profile.put(profile());
    const user = mount('/settings/learning');
    const interests = await screen.findByRole('group', { name: 'Maraqların' });
    await waitFor(() => {
      expect(within(interests).getByRole('button', { name: 'Musiqi' })).toBeEnabled();
    });
    vi.spyOn(opened.db.profile, 'put').mockRejectedValueOnce(new Error('full'));
    await user.click(within(interests).getByRole('button', { name: 'Biznes' }));
    expect(await screen.findByText('Parametr yadda saxlanmadı. Yenidən cəhd et.')).toBeVisible();
    expect(within(interests).getByRole('button', { name: 'Biznes' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect((await opened.db.profile.get('me'))?.interests).toEqual(['music']);
  });

  it('keeps the chips off until there is a profile to save them to', async () => {
    mount('/settings/learning');
    const interests = await screen.findByRole('group', { name: 'Maraqların' });
    expect(within(interests).getByRole('button', { name: 'Biznes' })).toBeDisabled();
  });
});

describe('the sound and look settings', () => {
  it('changes the accent, the voice source and the speed', async () => {
    const user = mount('/settings/sound');
    await user.click(await screen.findByRole('radio', { name: 'Britaniya' }));
    expect(useUiStore.getState().accent).toBe('uk');
    await user.click(screen.getByRole('radio', { name: /Cihazın səsi/ }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.audioSource).toBe('system');
    });
    await user.click(screen.getByRole('radio', { name: '1,25x' }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.playbackSpeed).toBe(1.25);
    });
    expect(screen.getByRole('radio', { name: /Yüksək keyfiyyətli səs/ })).toBeDisabled();
  });

  it('plays a sample sentence in the chosen accent', async () => {
    const user = mount('/settings/sound');
    await user.click(await screen.findByRole('button', { name: 'Səsi sına' }));
    expect(player.calls).toEqual([{ text: 'Hello, my name is Kamran.', accent: 'us', speed: 1 }]);
  });

  it('switches sound effects, theme, size, language, calm and hidden numbers', async () => {
    const user = mount('/settings/look');
    await user.click(await screen.findByRole('radio', { name: 'Qaranlıq' }));
    expect(useUiStore.getState().theme).toBe('dark');
    await user.click(screen.getByRole('radio', { name: 'Böyük' }));
    expect(useUiStore.getState().size).toBe('l');
    await user.click(screen.getByRole('switch', { name: /Sakit rejim/ }));
    expect(useUiStore.getState().calm).toBe(true);
    await user.click(screen.getByRole('switch', { name: /Rəqəmləri gizlət/ }));
    expect(useUiStore.getState().quiet).toBe(true);
    await user.click(screen.getByRole('radio', { name: 'English' }));
    expect(useUiStore.getState().uiLang).toBe('en');
  });

  it('turns the sound effects off', async () => {
    const user = mount('/settings/sound');
    await user.click(await screen.findByRole('switch', { name: /Səs effektləri/ }));
    expect(useUiStore.getState().sound).toBe(false);
  });
});

describe('the about section', () => {
  it('shows the version, the privacy promise and the links', async () => {
    const user = mount('/settings/about');
    expect(await screen.findByText(__APP_VERSION__)).toBeInTheDocument();
    expect(screen.getByText(/Hesab, server və izləmə yoxdur/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kömək və tez-tez verilən suallar' })).toHaveAttribute(
      'href',
      '/help',
    );
    expect(screen.getByRole('link', { name: 'Mənbələr və lisenziyalar' })).toHaveAttribute(
      'href',
      '/credits',
    );
    await user.click(screen.getByRole('button', { name: 'Klaviatura qısayolları' }));
    expect(useShortcutStore.getState().helpOpen).toBe(true);
  });
});

describe('the data section', () => {
  function mountData(handlers: { onRestored?: () => void; onReset?: () => void } = {}) {
    const user = userEvent.setup();
    const view = render(wrap(<DataSection {...handlers} />));
    return { user, view };
  }

  async function backupText(): Promise<string> {
    const source = await openDatabase(`settings-source-${counter}`);
    await seedDatabase(source.db);
    return serializeBackup(await exportBackup(source.db, NOW));
  }

  function upload(view: ReturnType<typeof render>, text: string, name = 'backup.json') {
    const input = view.container.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('no file input');
    return userEvent.upload(input, new File([text], name, { type: 'application/json' }));
  }

  it('says there is no backup yet, then downloads one and remembers when', async () => {
    const clicks: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      clicks.push(this.download);
    });
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    {
      const { user } = mountData();
      expect(await screen.findByText('Hələ ehtiyat nüsxə almamısan.')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Ehtiyat nüsxəni yüklə' }));
      await waitFor(() => {
        expect(clicks).toHaveLength(1);
      });
      expect(clicks[0]).toMatch(/^narenglish-backup-\d{4}-\d{2}-\d{2}\.json$/);
      expect(await screen.findByText(/^Son ehtiyat nüsxə: /)).toBeInTheDocument();
      expect(useSettingsStore.getState().values.lastBackupAt).not.toBeNull();
    }
  });

  it('refuses a file that is not a backup and leaves the data alone', async () => {
    const { view } = mountData();
    await seedDatabase(opened.db);
    const before = await opened.db.cards.count();
    await upload(view, 'hello');
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu fayl oxunmur');
    await upload(view, '{"hello":1}');
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Bu fayl NarEnglish ehtiyat nüsxəsi deyil',
      );
    });
    expect(await opened.db.cards.count()).toBe(before);
  });

  it('previews a backup, then restores it by merging and keeps a copy of the device first', async () => {
    const onRestored = vi.fn();
    const { user, view } = mountData({ onRestored });
    await opened.db.cards.bulkAdd(createItemCards('w-teacher#1', 'word', 'A1', NOW));
    await upload(view, await backupText());
    const dialog = await screen.findByRole('dialog', { name: 'Bərpa olunacaqlar' });
    expect(within(dialog).getByText('Faylın tarixi: 1 dekabr 2026')).toBeInTheDocument();
    const cardsRow = within(dialog).getByRole('row', { name: /Kartlar/ });
    expect(
      within(cardsRow)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['2', '4']);
    expect(within(dialog).getByRole('radio', { name: /Birləşdir/ })).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Bərpa et' }));
    await waitFor(() => {
      expect(onRestored).toHaveBeenCalledOnce();
    });
    expect(await opened.db.cards.count()).toBe(6);
    expect(await opened.db.snapshots.count()).toBe(1);
  });

  it('can replace everything instead', async () => {
    const onRestored = vi.fn();
    const { user, view } = mountData({ onRestored });
    await opened.db.cards.bulkAdd(createItemCards('w-door#1', 'word', 'A1', NOW));
    await upload(view, await backupText());
    const dialog = await screen.findByRole('dialog', { name: 'Bərpa olunacaqlar' });
    await user.click(within(dialog).getByRole('radio', { name: /Əvəz et/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Bərpa et' }));
    await waitFor(() => {
      expect(onRestored).toHaveBeenCalledOnce();
    });
    expect(await opened.db.cards.count()).toBe(2);
  });

  it('cancels without touching the data', async () => {
    const onRestored = vi.fn();
    const { user, view } = mountData({ onRestored });
    await upload(view, await backupText());
    const dialog = await screen.findByRole('dialog', { name: 'Bərpa olunacaqlar' });
    await user.click(within(dialog).getByRole('button', { name: 'İmtina et' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(onRestored).not.toHaveBeenCalled();
    expect(await opened.db.cards.count()).toBe(0);
  });

  it('offers to skip damaged rows', async () => {
    const { user, view } = mountData();
    const backup = JSON.parse(await backupText()) as { tables: Record<string, unknown[]> };
    backup.tables['cards'] = [...(backup.tables['cards'] ?? []), { id: 'broken' }];
    await upload(view, JSON.stringify(backup));
    expect(await screen.findByRole('alert')).toHaveTextContent('Faylda 1 zədəli sətir var');
    await user.click(screen.getByRole('button', { name: 'Zədəli sətirləri atla' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bərpa olunacaqlar' });
    expect(within(dialog).getByText('1 zədəli sətir atlanacaq.')).toBeInTheDocument();
  });

  it('lists the automatic copies and goes back to one after a confirmation', async () => {
    const onRestored = vi.fn();
    await seedDatabase(opened.db);
    await takeSnapshot(opened.db, NOW);
    await opened.db.cards.clear();
    const { user } = mountData({ onRestored });
    await user.click(await screen.findByRole('button', { name: 'Bu nüsxəyə qayıt' }));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Nüsxəyə qayıt' }));
    await waitFor(() => {
      expect(onRestored).toHaveBeenCalledOnce();
    });
    expect(await opened.db.cards.count()).toBe(2);
  });

  it('says there are no copies yet', async () => {
    mountData();
    expect(await screen.findByText(/Hələ nüsxə yoxdur/)).toBeInTheDocument();
  });

  it('exports the cards for Anki', async () => {
    const created: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      created.push(blob);
      return 'blob:anki';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    {
      const { user } = mountData();
      await user.click(await screen.findByRole('button', { name: 'CSV yüklə' }));
      expect(await screen.findByText('Eksport üçün hələ kart yoxdur.')).toBeInTheDocument();
      await opened.db.cards.bulkAdd(createItemCards('w-name#1', 'word', 'A1', NOW));
      await user.click(screen.getByRole('button', { name: 'CSV yüklə' }));
      expect(await screen.findByText('1 kart eksport olundu')).toBeInTheDocument();
      expect(created).toHaveLength(1);
      expect(await created[0]?.text()).toContain('"name","ad');
    }
  });

  it('changes how often the backup reminder comes', async () => {
    const { user } = mountData();
    await user.click(await screen.findByRole('combobox', { name: 'Ehtiyat nüsxə xatırlatması' }));
    await user.click(await screen.findByRole('option', { name: '30 gün' }));
    await waitFor(() => {
      expect(useSettingsStore.getState().values.backupReminderDays).toBe(30);
    });
  });

  it('deletes everything only after the word is typed', async () => {
    const onReset = vi.fn();
    const { user } = mountData({ onReset });
    await seedDatabase(opened.db);
    await user.click(await screen.findByRole('button', { name: 'Hər şeyi sil' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', { name: 'Hər şeyi sil' });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Təsdiq üçün «sil» yaz'), 'sil');
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    await waitFor(() => {
      expect(onReset).toHaveBeenCalledOnce();
    });
    expect(await opened.db.cards.count()).toBe(0);
  });
});
