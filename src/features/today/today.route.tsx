import '@/i18n/dict/lesson';
import '@/i18n/dict/today';
import { useState } from 'react';
import { Navigate } from 'react-router';
import { syncShell } from '@/app/shell-sync';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { QuestsPanel } from '../gamification/QuestsPanel';
import { ReflectionCard } from '../reflection/ReflectionCard';
import { InstallHint } from '@/pwa/InstallHint';
import { BackupReminderBanner } from '../settings/BackupReminderBanner';
import { loadToday, type TodayData } from './mission-service';
import { TodayView } from './TodayView';

type Loaded = { kind: 'welcome' } | { kind: 'today'; data: TodayData };

export function Component() {
  const { db } = useDatabase();
  const t = useT();
  const [version, setVersion] = useState(0);
  const loaded = useAsync<Loaded>(async () => {
    const profile = await db.profile.get('me');
    if (!profile?.onboardingDone) return { kind: 'welcome' };
    const now = new Date();
    const data = await loadToday(db, content, now);
    await syncShell(db, now);
    return { kind: 'today', data };
  }, [db, version]);

  const shortDay = () => {
    loadToday(db, content, new Date(), { asked: 'short' }).then(
      () => {
        setVersion((value) => value + 1);
      },
      () => undefined,
    );
  };

  if (loaded.status === 'loading') {
    return (
      <>
        <PageHeader title={t('nav.today')} />
        <div className="flex flex-col gap-4" aria-busy="true">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </>
    );
  }
  if (loaded.status === 'error') {
    return (
      <>
        <PageHeader title={t('nav.today')} />
        <EmptyState title={t('today.error.title')} description={t('today.error.body')} />
      </>
    );
  }
  if (loaded.data.kind === 'welcome') return <Navigate to="/welcome" replace />;
  return (
    <TodayView
      data={loaded.data.data}
      onShortDay={shortDay}
      extra={
        <>
          <ReflectionCard />
          <QuestsPanel />
        </>
      }
      banner={
        <>
          <InstallHint />
          <BackupReminderBanner />
        </>
      }
    />
  );
}
