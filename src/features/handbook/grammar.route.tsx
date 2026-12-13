import '@/i18n/dict/course';
import '@/i18n/dict/lesson';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import type { GrammarPoint } from '@/data/schemas';
import { CEFR_LEVELS } from '@/engine/taxonomy';
import { useShellStore } from '@/app/shell-store';
import { useT } from '@/i18n/use-t';
import { loadCourse } from '../course/course-data';

function byUnit(a: GrammarPoint, b: GrammarPoint): number {
  return (a.taughtIn[0] ?? a.id).localeCompare(b.taughtIn[0] ?? b.id);
}

function PointRow({ point }: { point: GrammarPoint }) {
  const t = useT();
  return (
    <li>
      <Link
        to={`/grammar/${point.id}`}
        className="flex items-start justify-between gap-4 px-4 py-3 transition-colors fast hover:bg-mist"
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span lang="az" className="text-body font-semibold text-ink">
            {point.titleAz}
          </span>
          <span lang="az" className="line-clamp-2 text-small text-ink-2">
            {point.summaryAz}
          </span>
        </span>
        <span className="flex shrink-0 flex-wrap justify-end gap-1.5 pt-0.5">
          {point.taughtIn.map((unit) => (
            <Badge key={unit} tone="neutral">
              {t('unit.number', { number: Number(unit.slice(-2)) })}
            </Badge>
          ))}
        </span>
      </Link>
    </li>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const current = useShellStore((state) => state.level);
  const data = useAsync(async () => {
    const [groups, course] = await Promise.all([
      Promise.all(
        CEFR_LEVELS.map(async (level) => ({ level, points: await content.grammar(level) })),
      ),
      loadCourse(db, content),
    ]);
    const unitId = [...course.statuses].find(([, status]) => status === 'current')?.[0] ?? null;
    return { groups, unitId };
  }, [db]);
  const groups =
    data.status === 'ready'
      ? data.data.groups
          .filter((group) => group.points.length > 0)
          .sort((a, b) => Number(b.level === current) - Number(a.level === current))
      : [];
  const unitId = data.status === 'ready' ? data.data.unitId : null;
  const lead = unitId
    ? groups.flatMap((group) => group.points).filter((point) => point.taughtIn.includes(unitId))
    : [];
  return (
    <>
      <PageHeader title={t('nav.grammar')} description={t('handbook.intro')} />
      {data.status === 'loading' ? <Skeleton className="h-64 w-full max-w-3xl" /> : null}
      {data.status === 'error' ? (
        <EmptyState fill title={t('lesson.error.title')} description={t('lesson.error.body')} />
      ) : null}
      {data.status === 'ready' ? (
        <div className="flex max-w-3xl flex-col gap-6">
          {lead.length > 0 ? (
            <section aria-labelledby="g-now" className="flex flex-col gap-3">
              <h2 id="g-now" className="text-title-s font-bold text-ink">
                {t('handbook.thisUnit')}
              </h2>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {lead.map((point) => (
                  <li key={point.id}>
                    <Panel variant="stage" padding="lg" className="flex flex-col gap-3">
                      <h3 lang="az" className="text-title font-semibold text-ink">
                        {point.titleAz}
                      </h3>
                      <p lang="az" className="text-read text-ink-2">
                        {point.summaryAz}
                      </p>
                      <Button asChild className="self-start">
                        <Link to={`/grammar/${point.id}`}>{t('handbook.open')}</Link>
                      </Button>
                    </Panel>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {groups.map((group) => (
            <details
              key={group.level}
              open={group.level === current}
              className="group rounded-m border border-line bg-paper"
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-m px-4 py-3 marker:hidden hover:bg-mist">
                <h2 className="text-title-s font-bold text-ink">
                  {t('handbook.level', { level: group.level })}
                </h2>
                <span className="text-small text-ink-2">
                  {t('handbook.count', { count: group.points.length })}
                </span>
                <ChevronDown
                  size={20}
                  aria-hidden="true"
                  className="ml-auto shrink-0 text-ink-2 transition-transform fast group-open:rotate-180"
                />
              </summary>
              <ul className="m-0 flex list-none flex-col divide-y divide-line border-t border-line p-0">
                {group.points
                  .slice()
                  .sort(byUnit)
                  .map((point) => (
                    <PointRow key={point.id} point={point} />
                  ))}
              </ul>
            </details>
          ))}
        </div>
      ) : null}
      {data.status === 'ready' && groups.length === 0 ? (
        <p className="text-body text-ink-2">{t('handbook.empty')}</p>
      ) : null}
    </>
  );
}
