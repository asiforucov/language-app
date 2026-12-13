import '@/i18n/dict/course';
import '@/i18n/dict/lesson';
import '@/i18n/dict/passport';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { LevelStamp } from '@/components/art/LevelStamp';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { levelCounts, loadCourse } from './course-data';
import { UnitStop } from './UnitStop';

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { level: param = '' } = useParams();
  const data = useAsync(() => loadCourse(db, content), [db]);
  if (data.status === 'loading') return <Skeleton className="h-64 w-full max-w-3xl" />;
  const level =
    data.status === 'ready'
      ? data.data.levels.find((candidate) => candidate.id.toLowerCase() === param.toLowerCase())
      : undefined;
  if (data.status !== 'ready' || !level) {
    return (
      <EmptyState
        fill
        display
        headingLevel={1}
        title={t('level.notFound')}
        action={
          <Button asChild>
            <Link to="/map">{t('nav.map')}</Link>
          </Button>
        }
      />
    );
  }
  const counts = levelCounts(level, data.data.statuses);
  const units = level.unitIds.flatMap((id) => {
    const summary = data.data.summaries.get(id);
    return summary ? [summary] : [];
  });
  const current = units.find((unit) => data.data.statuses.get(unit.id) === 'current');
  return (
    <>
      <PageHeader
        title={level.titleAz}
        className="max-w-5xl"
        description={`${t('map.levelProgress', { done: counts.done, total: level.unitIds.length })} · ${t('map.hours', { hours: level.hoursCumulative })}`}
        actions={
          <LevelStamp
            level={level.id}
            city={level.stamp.cityAz}
            earned={counts.authored > 0 && counts.done === level.unitIds.length}
            size={64}
          />
        }
      />
      <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <Panel
          variant="plain"
          padding="md"
          className="flex flex-col gap-3 lg:col-start-2 lg:row-start-1"
        >
          <h2 className="text-small font-medium text-ink-2">{t('level.canDo')}</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {level.canDoAz.map((line) => (
              <li key={line} lang="az" className="text-read text-ink">
                {line}
              </li>
            ))}
          </ul>
        </Panel>
        <ol className="m-0 ml-3.5 flex list-none flex-col gap-3 border-l-2 border-dashed border-line-strong p-0 pl-9 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {units.map((unit) => (
            <UnitStop
              key={unit.id}
              unit={unit}
              status={data.data.statuses.get(unit.id) ?? 'locked'}
              lessonsDone={data.data.progress.get(unit.id)?.lessonsDone.length ?? 0}
              here={current?.id === unit.id}
            />
          ))}
          {units.length === 0 ? <li className="text-body text-ink-2">{t('course.soon')}</li> : null}
          {counts.planned > 0 && units.length > 0 ? (
            <li className="text-small text-ink-2">{t('map.soon', { count: counts.planned })}</li>
          ) : null}
        </ol>
        <Panel
          variant="plain"
          padding="md"
          className="flex flex-col gap-3 lg:col-start-2 lg:row-start-2"
        >
          <h2 className="text-small font-medium text-ink-2">
            {t('cp.title', { level: level.id })}
          </h2>
          <p className="text-small text-ink-2">{t('cp.lead')}</p>
          <Button asChild variant="secondary" className="self-start">
            <Link to={`/checkpoint/${level.id.toLowerCase()}`}>{t('cp.start')}</Link>
          </Button>
        </Panel>
      </div>
    </>
  );
}
