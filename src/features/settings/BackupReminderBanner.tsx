import '@/i18n/dict/settings';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { showToast } from '@/components/ui/Toast';
import { backupReminder } from '@/data/backup-reminder';
import { downloadBackup } from '@/data/backup-download';
import { useDatabase } from '@/data/db-context';
import { useSettingsStore } from '@/data/settings';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';

export const SNOOZE_KEY = 'narenglish:backup-snoozed';

function snoozed(): boolean {
  try {
    return window.sessionStorage.getItem(SNOOZE_KEY) === '1';
  } catch {
    return false;
  }
}

export function BackupReminderBanner() {
  const t = useT();
  const { db } = useDatabase();
  const ready = useSettingsStore((state) => state.ready);
  const values = useSettingsStore((state) => state.values);
  const profile = useAsync(() => db.profile.get('me'), [db]);
  const [hidden, setHidden] = useState(snoozed);
  const [busy, setBusy] = useState(false);
  if (!ready || hidden || profile.status !== 'ready') return null;
  const reminder = backupReminder(
    new Date(),
    values.lastBackupAt,
    profile.data?.createdAt,
    values.backupReminderDays,
  );
  if (!reminder.due) return null;

  const download = () => {
    setBusy(true);
    downloadBackup(db)
      .then(async (name) => {
        await useSettingsStore.getState().init(db);
        showToast({ tone: 'success', message: t('settings.data.exported', { name }) });
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('settings.saveFailed') });
      })
      .finally(() => {
        setBusy(false);
      });
  };

  return (
    <Panel
      variant="muted"
      padding="sm"
      role="region"
      aria-label={t('settings.data.export')}
      className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 md:px-5"
    >
      <p lang="az" className="measure text-body text-ink">
        {reminder.days === null
          ? t('settings.remind.never')
          : t('settings.remind.days', { days: reminder.days })}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          loading={busy}
          icon={<Download size={16} aria-hidden="true" />}
          onClick={download}
        >
          {t('settings.data.export.button')}
        </Button>
        <Button
          variant="tertiary"
          size="sm"
          onClick={() => {
            try {
              window.sessionStorage.setItem(SNOOZE_KEY, '1');
            } catch {
              return;
            } finally {
              setHidden(true);
            }
          }}
        >
          {t('settings.remind.later')}
        </Button>
      </div>
    </Panel>
  );
}
