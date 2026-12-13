import '@/i18n/dict/course';
import '@/i18n/dict/lesson';
import { Link } from 'react-router';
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
import { levelCounts, loadCourse, type CourseData } from './course-data';
import { UnitNode } from './UnitNode';

function Course({ data }: { data: CourseData }) {
  const t = useT();
  const rows = data.levels.map((level, index) => {
    const units = level.unitIds.flatMap((id) => {
      const summary = data.summaries.get(id);
      return summary ? [summary] : [];
    });
    return { level, units, index, counts: levelCounts(level, data.statuses) };
  });
  const lead = rows
    .flatMap((row) => row.units)
    .find((unit) => data.statuses.get(unit.id) === 'current');
  const future = rows.filter((row) => row.units.length === 0);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      {lead ? (
        <Panel
          variant="stage"
          padding="lg"
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-small font-medium text-ink-2">{t('map.here')}</span>
            <h2 lang="az" className="font-display text-title-s font-semibold text-ink">
              {lead.titleAz}
            </h2>
            <p lang="az" className="measure text-read text-ink-2">
              {lead.canDoAz}
            </p>
          </div>
          <Button asChild size="lg">
            <Link to={`/unit/${lead.id}`}>{t('action.continue')}</Link>
          </Button>
        </Panel>
      ) : null}
      <nav aria-label={t('map.jump')} className="sticky top-0 z-10 -mx-4 flex gap-2 overflow-x-auto bg-paper/95 px-4 py-2 backdrop-blur">
        {rows
          .filter((row) => row.units.length > 0)
          .map(({ level }) => (
            <a
              key={level.id}
              href={`#level-${level.id}`}
              className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-line-strong px-4 text-small font-semibold text-ink hover:bg-mist pointer-coarse:min-h-11"
            >
              {level.id}
            </a>
          ))}
      </nav>
      <ol className="m-0 flex list-none flex-col gap-12 p-0">
        {rows
          .filter((row) => row.units.length > 0)
          .map(({ level, units, counts }) => {
            const current = units.find((unit) => data.statuses.get(unit.id) === 'current');
            return (
              <li key={level.id}>
                <section aria-labelledby={`level-${level.id}`} className="flex flex-col gap-2">
                  <header className="flex items-center gap-4 rounded-l border border-line bg-indigo-soft p-4">
                    <LevelStamp
                      level={level.id}
                      city={level.stamp.cityAz}
                      earned={counts.authored > 0 && counts.done === level.unitIds.length}
                      size={56}
                    />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <h2
                        id={`level-${level.id}`}
                        className="scroll-mt-16 font-display text-title-s font-semibold text-ink"
                      >
                        <Link
                          to={`/level/${level.id.toLowerCase()}`}
                          className="inline-flex min-h-9 items-center hover:underline"
                        >
                          {level.id} · {level.titleAz}
                        </Link>
                      </h2>
                      <p className="tabular text-small text-ink-2">
                        {t('map.levelProgress', { done: counts.done, total: level.unitIds.length })}
                        {' · '}
                        {t('map.hours', { hours: level.hoursCumulative })}
                      </p>
                    </div>
                  </header>
                  <ol className="m-0 flex list-none flex-col items-center p-0 pt-4">
                    {units.map((unit, index) => (
                      <UnitNode
                        key={unit.id}
                        unit={unit}
                        status={data.statuses.get(unit.id) ?? 'open'}
                        lessonsDone={data.progress.get(unit.id)?.lessonsDone.length ?? 0}
                        index={index}
                        here={current?.id === unit.id}
                      />
                    ))}
                  </ol>
                  {counts.planned > 0 ? (
                    <p className="text-center text-small text-ink-2">
                      {t('map.soon', { count: counts.planned })}
                    </p>
                  ) : null}
                </section>
              </li>
            );
          })}
      </ol>
      {future.length > 0 ? (
        <p className="text-small text-ink-2">
          {t('map.soonLevels', { levels: future.map((row) => row.level.id).join(', ') })}
        </p>
      ) : null}
    </div>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const data = useAsync(() => loadCourse(db, content), [db]);

  return (
    <>
      <PageHeader title={t('nav.map')} description={t('map.subtitle')} />
      {data.status === 'loading' ? <Skeleton className="mx-auto h-64 w-full max-w-xl" /> : null}
      {data.status === 'error' ? (
        <EmptyState title={t('lesson.error.title')} description={t('lesson.error.body')} />
      ) : null}
      {data.status === 'ready' ? <Course data={data.data} /> : null}
    </>
  );
}
