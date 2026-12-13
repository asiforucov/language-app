import '@/i18n/dict/settings';
import { Bell, CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { SwitchField } from '@/components/ui/Switch';
import { showToast } from '@/components/ui/Toast';
import { useSettingsStore } from '@/data/settings';
import { translate } from '@/i18n/translate';
import { useT } from '@/i18n/use-t';
import { downloadText } from '@/lib/download';
import { buildIcs, ICS_FILE_NAME } from '@/lib/ics';
import { SectionList, SettingRow } from './SettingRow';
import { useSaveSetting } from './use-save-setting';

const DEFAULT_TIME = '20:00';
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

type Permission = NotificationPermission | 'unsupported';

function currentPermission(): Permission {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

function TimeRow({ value }: { value: string }) {
  const t = useT();
  const save = useSaveSetting();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <SettingRow id="reminder-time" label={t('settings.time')}>
      <Input
        type="time"
        aria-labelledby="reminder-time-label"
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value);
          if (TIME.test(event.target.value)) save('reminderTime', event.target.value);
        }}
        onBlur={() => {
          setDraft(null);
        }}
      />
    </SettingRow>
  );
}

function NotificationRow() {
  const t = useT();
  const [permission, setPermission] = useState<Permission>(currentPermission);
  const ask = () => {
    Notification.requestPermission()
      .then((result) => {
        setPermission(result);
      })
      .catch(() => undefined);
  };
  return (
    <SettingRow id="notify" label={t('settings.notify')} hint={t('settings.notify.hint')}>
      <div className="flex flex-col gap-2 md:items-end">
        {permission === 'default' ? (
          <Button variant="secondary" icon={<Bell size={18} aria-hidden="true" />} onClick={ask}>
            {t('settings.notify.ask')}
          </Button>
        ) : null}
        {permission === 'granted' ? (
          <p className="text-small font-medium text-leaf">{t('settings.notify.granted')}</p>
        ) : null}
        {permission === 'denied' ? (
          <p className="text-small text-ink-2 md:text-right">{t('settings.notify.denied')}</p>
        ) : null}
        {permission === 'unsupported' ? (
          <p className="text-small text-ink-2 md:text-right">{t('settings.notify.unsupported')}</p>
        ) : null}
      </div>
    </SettingRow>
  );
}

export function RemindersSection() {
  const t = useT();
  const save = useSaveSetting();
  const time = useSettingsStore((state) => state.values.reminderTime);
  const [lastTime, setLastTime] = useState(DEFAULT_TIME);
  const enabled = time !== null;

  const download = () => {
    if (time === null) return;
    const text = buildIcs({
      time,
      now: new Date(),
      title: translate('settings.ics.event', 'A1', 'az'),
      description: translate('settings.ics.eventBody', 'A1', 'az'),
      url: `${window.location.origin}/today`,
    });
    downloadText(ICS_FILE_NAME, text, 'text/calendar');
    showToast({ tone: 'success', message: t('settings.ics.done', { name: ICS_FILE_NAME }) });
  };

  return (
    <SectionList>
      <SwitchField
        label={t('settings.reminder')}
        hint={t('settings.reminder.hint')}
        checked={enabled}
        onCheckedChange={(checked) => {
          if (checked) save('reminderTime', lastTime);
          else {
            if (time !== null) setLastTime(time);
            save('reminderTime', null);
          }
        }}
        className="py-4"
      />
      {time !== null ? <TimeRow value={time} /> : null}
      <SettingRow id="ics" label={t('settings.ics')} hint={t('settings.ics.hint')}>
        <div className="flex flex-col gap-2 md:items-end">
          <Button
            variant="secondary"
            disabled={!enabled}
            icon={<CalendarPlus size={18} aria-hidden="true" />}
            onClick={download}
          >
            {t('settings.ics.button')}
          </Button>
          {!enabled ? (
            <p className="text-small text-ink-2 md:text-right">{t('settings.ics.needTime')}</p>
          ) : null}
        </div>
      </SettingRow>
      <NotificationRow />
    </SectionList>
  );
}
