import '@/i18n/dict/passport';
import { Printer } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { StampSvg } from '@/components/StampSvg';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { CEFR_LEVELS } from '@/engine/taxonomy';
import { useT } from '@/i18n/use-t';
import { formatDateAz } from '@/lib/datetime';
import { usePrintLight } from '@/lib/use-print-light';
import { SECTION_KEYS } from '../checkpoint/CheckpointSummary';
import { loadStamps } from './stamps';

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { level: param = '' } = useParams();
  const level = CEFR_LEVELS.find((candidate) => candidate.toLowerCase() === param.toLowerCase());
  const loaded = useAsync(async () => {
    const [levels, stamps, profile] = await Promise.all([
      content.levels(),
      loadStamps(db),
      db.profile.get('me'),
    ]);
    return {
      entry: levels.find((candidate) => candidate.id === level) ?? null,
      stamp: level ? (stamps[level] ?? null) : null,
      name: profile?.name ?? null,
    };
  }, [db, level]);

  usePrintLight();

  if (loaded.status === 'loading') return <Skeleton className="h-96 w-full max-w-3xl" />;
  const data = loaded.status === 'ready' ? loaded.data : null;
  if (!level || !data?.entry || !data.stamp) {
    return (
      <EmptyState
        fill
        title={t('cert.notEarned')}
        action={
          <Button asChild>
            <Link to="/passport">{t('cp.toPassport')}</Link>
          </Button>
        }
      />
    );
  }
  const { entry, stamp, name } = data;
  return (
    <>
      <PageHeader
        title={t('cert.title')}
        className="max-w-3xl print:hidden"
        actions={
          <>
            <Button asChild variant="tertiary">
              <Link to="/passport">{t('cp.toPassport')}</Link>
            </Button>
            <Button
              icon={<Printer size={18} aria-hidden="true" />}
              onClick={() => {
                window.print();
              }}
            >
              {t('cert.print')}
            </Button>
          </>
        }
      />
      <article
        aria-labelledby="cert-title"
        className="mx-auto flex max-w-3xl flex-col items-center gap-6 rounded-l border-4 border-double border-nar bg-tile p-8 text-center text-on-tile md:p-12"
      >
        <h2 id="cert-title" className="font-display text-title font-semibold">
          {t('cert.title')}
        </h2>
        {name ? <p className="text-read">{t('cert.for', { name })}</p> : null}
        <StampSvg city={entry.stamp.cityAz} level={level} date={stamp.date} size={180} />
        <div className="flex flex-col gap-1">
          <p className="font-display text-title-s font-semibold">
            {t('cert.level', { level, city: entry.stamp.cityAz })}
          </p>
          <p className="tabular text-read">{t('cert.date', { date: formatDateAz(stamp.date) })}</p>
          <p className="tabular text-read">
            {t('cert.score', { percent: Math.round(stamp.score * 100) })}
          </p>
        </div>
        <ul className="m-0 grid w-full max-w-sm list-none grid-cols-2 gap-x-6 gap-y-1 p-0 text-left text-small">
          {Object.entries(stamp.sections).map(([id, score]) => {
            const key = SECTION_KEYS[id];
            return (
              <li key={id} className="flex justify-between gap-2">
                <span>{key ? t(key) : id}</span>
                <span className="tabular font-semibold">{Math.round(score * 100)}%</span>
              </li>
            );
          })}
        </ul>
        <p className="measure text-caption">{t('cert.note')}</p>
      </article>
    </>
  );
}
