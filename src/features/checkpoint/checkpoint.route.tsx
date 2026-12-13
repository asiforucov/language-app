import '@/i18n/dict/passport';
import { ClipboardCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { FocusLayout } from '@/app/layouts/FocusLayout';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { checkpointMinutes } from '@/engine/checkpoint';
import { CEFR_LEVELS } from '@/engine/taxonomy';
import { useT } from '@/i18n/use-t';
import { loadCheckpointRun, type CheckpointRun } from './checkpoint-data';
import { CheckpointRunner } from './CheckpointRunner';
import { SECTION_KEYS } from './CheckpointSummary';

function Frame({
  title,
  primary,
  children,
}: {
  title: string;
  primary?: React.ReactNode;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <FocusLayout
      onClose={() => {
        void navigate('/passport');
      }}
      progress={<p className="truncate text-small font-medium text-ink-2">{title}</p>}
      primary={primary ?? <span />}
    >
      <h1 className="sr-only">{title}</h1>
      {children}
    </FocusLayout>
  );
}

function Intro({ run, onStart }: { run: CheckpointRun; onStart: () => void }) {
  const t = useT();
  const title = t('cp.title', { level: run.level });
  const { overall, perSection } = run.checkpoint.passRule;
  return (
    <Frame
      title={title}
      primary={
        <Button size="lg" className="flex-1 md:flex-none" onClick={onStart}>
          {run.stored ? t('cp.resume') : t('cp.start')}
        </Button>
      }
    >
      <div className="flex flex-col gap-5 pb-4">
        <h2 className="font-display text-title font-semibold text-ink">{title}</h2>
        <p className="measure text-read text-ink">{t('cp.lead')}</p>
        <p className="measure text-read text-ink-2">
          {t('cp.minutes', { minutes: checkpointMinutes(run.checkpoint) })}
        </p>
        <section aria-labelledby="cp-parts" className="flex flex-col gap-2">
          <h3 id="cp-parts" className="text-small font-medium text-ink-2">
            {t('cp.parts')}
          </h3>
          <ul className="m-0 flex max-w-md list-none flex-col divide-y divide-line rounded-m border border-line p-0">
            {run.checkpoint.sections.map((section) => {
              const key = SECTION_KEYS[section.id];
              return (
                <li
                  key={section.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <span className="text-read text-ink">{key ? t(key) : section.titleAz}</span>
                  <span className="tabular text-small text-ink-2">
                    {t('cp.partMinutes', { minutes: section.minutes })}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
        <p className="measure text-small text-ink-2">
          {t('cp.rule', {
            overall: Math.round(overall * 100),
            section: Math.round(perSection * 100),
          })}
        </p>
      </div>
    </Frame>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const location = useLocation();
  const { level: param = '' } = useParams();
  const level = CEFR_LEVELS.find((candidate) => candidate.toLowerCase() === param.toLowerCase());
  const [started, setStarted] = useState(false);
  const loaded = useAsync(
    () => (level ? loadCheckpointRun(db, content, level) : Promise.resolve(null)),
    [db, level, location.key],
  );
  const title = level ? t('cp.title', { level }) : t('nav.passport');

  if (loaded.status === 'loading') {
    return (
      <Frame title={title}>
        <Skeleton className="h-64 w-full" />
      </Frame>
    );
  }
  if (loaded.status === 'error' || loaded.data === null) {
    return (
      <Frame title={title}>
        <EmptyState
          fill
          icon={ClipboardCheck}
          title={loaded.status === 'error' ? t('cp.error') : t('cp.missing.title')}
          {...(loaded.status === 'error' ? {} : { description: t('cp.missing.body') })}
          action={
            <Button asChild>
              <Link to="/passport">{t('cp.toPassport')}</Link>
            </Button>
          }
        />
      </Frame>
    );
  }
  if (!started) {
    return <Intro key={location.key} run={loaded.data} onStart={() => setStarted(true)} />;
  }
  return <CheckpointRunner key={location.key} run={loaded.data} />;
}
