import '@/i18n/dict/labs';
import { BookOpenText } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useShellStore } from '@/app/shell-store';
import type { CefrLevel } from '@/engine/taxonomy';
import type { UnitStatus } from '@/engine/unit-status';
import { useT } from '@/i18n/use-t';
import { loadCourse } from '../course/course-data';
import { LabTabs } from './LabTabs';

interface StoryRow {
  id: string;
  titleAz: string;
  titleEn: string;
  unitId: string;
  unitTitle: string;
  status: UnitStatus;
}

interface LevelGroup {
  level: CefrLevel;
  titleAz: string;
  stories: StoryRow[];
}

async function load(db: NarDb): Promise<LevelGroup[]> {
  const course = await loadCourse(db, content);
  const groups = await Promise.all(
    course.levels.map(async (level) => {
      const stories = await content.stories(level.id);
      const rows = level.unitIds.flatMap((unitId): StoryRow[] => {
        const summary = course.summaries.get(unitId);
        const story = summary
          ? stories.find((candidate) => candidate.unitId === unitId)
          : undefined;
        if (!summary || !story) return [];
        return [
          {
            id: story.id,
            titleAz: story.titleAz,
            titleEn: story.titleEn,
            unitId,
            unitTitle: summary.titleAz,
            status: course.statuses.get(unitId) ?? 'locked',
          },
        ];
      });
      return { level: level.id, titleAz: level.titleAz, stories: rows };
    }),
  );
  return groups.filter((group) => group.stories.length > 0);
}

function StatusBadge({ status }: { status: UnitStatus }) {
  const t = useT();
  if (status === 'done') return <Badge tone="leaf">{t('labs.read.done')}</Badge>;
  if (status === 'current') return <Badge tone="indigo">{t('labs.read.current')}</Badge>;
  return <Badge>{t('labs.read.later')}</Badge>;
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const loaded = useAsync(() => load(db), [db]);
  const current = useShellStore((state) => state.level);

  return (
    <>
      <PageHeader title={t('nav.read')} description={t('labs.read.lead')} />
      <LabTabs />
      {loaded.status === 'loading' ? (
        <div className="flex max-w-3xl flex-col gap-3" aria-busy="true">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}
      {loaded.status === 'error' ? <EmptyState title={t('labs.read.error')} /> : null}
      {loaded.status === 'ready' && loaded.data.length === 0 ? (
        <EmptyState
          fill
          icon={BookOpenText}
          title={t('labs.read.empty')}
          description={t('labs.read.emptyBody')}
        />
      ) : null}
      {loaded.status === 'ready' && loaded.data.length > 0 ? (
        <div className="flex max-w-3xl flex-col gap-8">
          {loaded.data
            .slice()
            .sort((a, b) => Number(b.level === current) - Number(a.level === current))
            .map((group) => (
              <section
                key={group.level}
                aria-labelledby={`read-${group.level}`}
                className="flex flex-col gap-3"
              >
                <h2
                  id={`read-${group.level}`}
                  className="flex items-center gap-3 text-title-s font-bold text-ink"
                >
                  <Badge tone="indigo">{group.level}</Badge>
                  {group.titleAz}
                </h2>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {group.stories.map((story) => (
                    <li key={story.id}>
                      <Panel
                        variant={story.status === 'current' ? 'framed' : 'plain'}
                        padding="md"
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3"
                      >
                        <div className="flex min-w-0 flex-col gap-1">
                          <h3 className="text-body font-semibold text-ink">
                            <span lang="az">{story.titleAz}</span>
                          </h3>
                          <p lang="en" className="text-small text-ink-2">
                            {story.titleEn}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-small text-ink-2">
                              {t('labs.read.unit', { unit: story.unitTitle })}
                            </span>
                            <StatusBadge status={story.status} />
                          </div>
                        </div>
                        <Button
                          asChild
                          variant={story.status === 'current' ? 'primary' : 'secondary'}
                          size="sm"
                        >
                          <Link to={`/lab/read/${story.id}`}>
                            {t('labs.read.open')}
                            <span className="sr-only">: {story.titleAz}</span>
                          </Link>
                        </Button>
                      </Panel>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      ) : null}
    </>
  );
}
