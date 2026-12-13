import '@/i18n/dict/offline';
import { Share, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Panel } from '@/components/ui/Panel';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { isIos, isStandalone, usePwaStore } from './pwa-store';

export const INSTALL_HINT_KEY = 'narenglish:install-hint';

function dismissed(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_HINT_KEY) !== null;
  } catch {
    return true;
  }
}

export function InstallHint() {
  const t = useT();
  const { db } = useDatabase();
  const event = usePwaStore((state) => state.installEvent);
  const installed = usePwaStore((state) => state.installed);
  const [hidden, setHidden] = useState(dismissed);
  const started = useAsync(async () => (await db.activity.count()) > 0, [db]);
  const ios = isIos();
  if (hidden || installed || isStandalone()) return null;
  if (started.status !== 'ready' || !started.data) return null;
  if (!event && !ios) return null;

  const close = () => {
    try {
      window.localStorage.setItem(INSTALL_HINT_KEY, new Date().toISOString());
    } catch {
      return;
    } finally {
      setHidden(true);
    }
  };

  return (
    <Panel
      variant="muted"
      padding="sm"
      role="region"
      aria-label={t('offline.install')}
      className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 md:px-5"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-body font-medium text-ink">{t('offline.install')}</p>
        <p lang="az" className="measure text-small text-ink-2">
          {event ? t('offline.install.hint') : t('offline.install.ios')}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {event ? (
          <Button
            size="sm"
            icon={<Share size={16} aria-hidden="true" />}
            onClick={() => {
              event
                .prompt()
                .then(close)
                .catch(() => undefined);
            }}
          >
            {t('offline.install.button')}
          </Button>
        ) : null}
        <IconButton label={t('action.close')} icon={X} size="sm" tooltip={false} onClick={close} />
      </div>
    </Panel>
  );
}
