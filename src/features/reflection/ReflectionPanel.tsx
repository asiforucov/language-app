import '@/i18n/dict/reflection';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDatabase } from '@/data/db-context';
import { useReload } from '@/data/use-reload';
import { useT } from '@/i18n/use-t';
import { formatDateNumeric } from '@/lib/datetime';
import { ReflectionForm } from './ReflectionForm';
import { loadReflections, reflectionDay } from './reflection-data';

const SHOWN = 8;

function Meter({ value }: { value: number }) {
  const t = useT();
  return (
    <span
      role="img"
      aria-label={t('reflection.history.confidence', { value })}
      className="flex gap-1"
    >
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          aria-hidden="true"
          className={`h-2 w-5 rounded-full ${step <= value ? 'bg-indigo' : 'bg-mist shadow-[inset_0_0_0_1px_var(--line-strong)]'}`}
        />
      ))}
    </span>
  );
}

export function ReflectionPanel() {
  const t = useT();
  const { db } = useDatabase();
  const { state, reload } = useReload(() => loadReflections(db), [db]);
  const [open, setOpen] = useState(false);
  if (state.status === 'loading') return <Skeleton className="h-32 w-full" aria-busy="true" />;
  const rows = state.status === 'ready' ? state.data : [];
  const today = reflectionDay(new Date());
  const answered = rows.some((row) => row.week === today.week);
  return (
    <Panel
      padding="md"
      role="region"
      aria-labelledby="reflection-history-title"
      className="flex flex-col gap-4"
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex flex-col gap-1">
          <h2 id="reflection-history-title" className="text-title-s font-semibold text-ink">
            {t('reflection.title')}
          </h2>
          <p className="text-small text-ink-2">{t('reflection.lead')}</p>
        </div>
        {!answered && !open ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setOpen(true);
            }}
          >
            {t('reflection.history.answer')}
          </Button>
        ) : null}
      </header>
      {open && !answered ? (
        <ReflectionForm
          onSaved={() => {
            setOpen(false);
            reload();
          }}
          onLater={() => {
            setOpen(false);
          }}
        />
      ) : null}
      {rows.length === 0 ? (
        <p className="text-small text-ink-2">{t('reflection.history.empty')}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {rows.slice(0, SHOWN).map((row) => (
            <li key={row.week} className="flex flex-col gap-1.5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className="tabular text-small font-medium text-ink">
                  {t('reflection.history.week', { date: formatDateNumeric(row.date) })}
                </span>
                <Meter value={row.confidence} />
              </div>
              {row.focus !== '' ? (
                <p lang="az" className="measure text-small text-ink-2">
                  {row.focus}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
