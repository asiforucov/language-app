import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { NarMark } from '@/components/brand/NarMark';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDatabase } from '@/data/db';
import { translate } from '@/i18n/translate';
import { useShellStore } from '@/app/shell-store';
import { useUiStore } from '@/app/ui-store';

export function RouteError() {
  const error = useRouteError();
  const level = useShellStore((state) => state.level);
  const pref = useUiStore((state) => state.uiLang);
  const t = (key: Parameters<typeof translate>[0]) => translate(key, level, pref);
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const [exporting, setExporting] = useState(false);
  const exportData = () => {
    setExporting(true);
    void Promise.all([getDatabase(), import('@/data/backup-download')])
      .then(([{ db }, { downloadBackup }]) => downloadBackup(db))
      .finally(() => {
        setExporting(false);
      });
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-6">
      <NarMark size={48} />
      <EmptyState
        icon={TriangleAlert}
        title={notFound ? t('notFound.title') : t('error.title')}
        description={notFound ? t('notFound.body') : t('error.body')}
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button
              onClick={() => {
                window.location.assign(notFound ? '/today' : window.location.href);
              }}
            >
              {notFound ? t('placeholder.action') : t('error.reload')}
            </Button>
            {notFound ? null : (
              <Button variant="secondary" loading={exporting} onClick={exportData}>
                {t('action.exportBackup')}
              </Button>
            )}
          </div>
        }
      />
    </main>
  );
}
