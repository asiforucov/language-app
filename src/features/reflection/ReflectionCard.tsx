import '@/i18n/dict/reflection';
import { useState } from 'react';
import { Panel } from '@/components/ui/Panel';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { ReflectionForm } from './ReflectionForm';
import { loadReflections, reflectionDay, reflectionDue, SNOOZE_KEY } from './reflection-data';

function snoozedFor(week: string): boolean {
  try {
    return window.sessionStorage.getItem(SNOOZE_KEY) === week;
  } catch {
    return false;
  }
}

export function ReflectionCard() {
  const t = useT();
  const { db } = useDatabase();
  const loaded = useAsync(() => loadReflections(db), [db]);
  const day = reflectionDay(new Date());
  const [hidden, setHidden] = useState(() => snoozedFor(day.week));
  if (loaded.status !== 'ready' || hidden || !reflectionDue(day, loaded.data)) return null;
  return (
    <Panel
      padding="md"
      role="region"
      aria-labelledby="reflection-title"
      className="flex flex-col gap-4"
    >
      <header className="flex flex-col gap-1">
        <h2 id="reflection-title" className="text-title-s font-semibold text-ink">
          {t('reflection.title')}
        </h2>
        <p className="text-small text-ink-2">{t('reflection.lead')}</p>
      </header>
      <ReflectionForm
        onSaved={() => {
          setHidden(true);
        }}
        onLater={() => {
          try {
            window.sessionStorage.setItem(SNOOZE_KEY, day.week);
          } catch {
            return;
          } finally {
            setHidden(true);
          }
        }}
      />
    </Panel>
  );
}
