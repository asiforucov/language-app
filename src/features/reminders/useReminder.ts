import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { showToast } from '@/components/ui/Toast';
import { useDatabase } from '@/data/db-context';
import { useSettingsStore } from '@/data/settings';
import { localDateKey } from '@/engine/dates';
import { useT } from '@/i18n/use-t';
import { localTimeZone } from '@/lib/time-zone';
import { markShown, readShown, reminderDue } from './reminder-clock';

const CHECK_EVERY_MS = 30_000;

export function useReminder(): void {
  const t = useT();
  const { db } = useDatabase();
  const navigate = useNavigate();
  const time = useSettingsStore((state) => state.values.reminderTime);
  const message = t('settings.reminder.toast');
  const start = t('action.start');

  useEffect(() => {
    if (time === null) return undefined;
    let active = true;
    const check = async () => {
      const now = new Date();
      const today = localDateKey(now, localTimeZone());
      if (!reminderDue(now, time, readShown(), today)) return;
      markShown(today);
      const row = await db.activity.get(today);
      if (!active || (row?.minutes ?? 0) > 0) return;
      showToast({
        tone: 'info',
        message,
        duration: 20_000,
        action: {
          label: start,
          onClick: () => {
            void navigate('/today');
          },
        },
      });
      if (document.hidden && typeof Notification !== 'undefined') {
        if (Notification.permission === 'granted') {
          try {
            new Notification('NarEnglish', { body: message, tag: 'narenglish-reminder' });
          } catch {
            return;
          }
        }
      }
    };
    const timer = window.setInterval(() => {
      check().catch(() => undefined);
    }, CHECK_EVERY_MS);
    check().catch(() => undefined);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [db, time, message, start, navigate]);
}
