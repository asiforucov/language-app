import '@/i18n/dict/labs';
import { content } from '@/data/content-loader';
import { PenLine } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import type { NarDb } from '@/data/db';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import {
  loadStatuses,
  loadUnitTasks,
  templateTasks,
  type TaskStatus,
  type WriteTask,
} from './write-data';
import { LabTabs } from './LabTabs';

interface Loaded {
  tasks: WriteTask[];
  templates: WriteTask[];
  statuses: Map<string, TaskStatus>;
}

async function load(db: NarDb): Promise<Loaded> {
  const [tasks] = await Promise.all([loadUnitTasks(db, content)]);
  const templates = templateTasks();
  return {
    tasks,
    templates,
    statuses: await loadStatuses(
      db,
      [...tasks, ...templates].map((task) => task.id),
    ),
  };
}

const STEPS: readonly { title: DictKey; body: DictKey }[] = [
  { title: 'labs.write.step1', body: 'labs.write.step1Body' },
  { title: 'labs.write.step2', body: 'labs.write.step2Body' },
  { title: 'labs.write.step3', body: 'labs.write.step3Body' },
  { title: 'labs.write.step4', body: 'labs.write.step4Body' },
];

function StatusBadge({ status }: { status: TaskStatus | undefined }) {
  const t = useT();
  if (status?.rating) return <Badge tone="leaf">{t('labs.write.statusRated')}</Badge>;
  if (status?.draft) return <Badge tone="saffron">{t('labs.write.statusDraft')}</Badge>;
  return <Badge>{t('labs.write.statusNew')}</Badge>;
}

function TaskRow({
  task,
  status,
  lead,
}: {
  task: WriteTask;
  status: TaskStatus | undefined;
  lead: boolean;
}) {
  const t = useT();
  return (
    <li>
      <Panel
        variant={lead ? 'stage' : 'plain'}
        padding={lead ? 'lg' : 'md'}
        className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-3')}
      >
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="indigo">{task.level}</Badge>
            <h3 lang="az" className="text-body font-semibold text-ink">
              {task.titleAz}
            </h3>
            <StatusBadge status={status} />
          </div>
          <p lang="az" className="measure text-read text-ink-2">
            {task.promptAz}
          </p>
        </div>
        <Button asChild variant={lead ? 'primary' : 'secondary'} size={lead ? 'md' : 'sm'}>
          <Link to={`/lab/write/${task.id}`}>
            {status?.draft ? t('labs.write.continue') : t('labs.write.write')}
            <span lang="az" className="sr-only">
              : {task.titleAz}
            </span>
          </Link>
        </Button>
      </Panel>
    </li>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const loaded = useAsync(() => load(db), [db]);
  return (
    <>
      <PageHeader title={t('nav.write')} description={t('labs.write.lead')} />
      <LabTabs />
      {loaded.status === 'loading' ? (
        <div className="flex max-w-4xl flex-col gap-3" aria-busy="true">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : null}
      {loaded.status === 'error' ? <EmptyState title={t('labs.write.error')} /> : null}
      {loaded.status === 'ready' ? (
        <div className="flex max-w-4xl flex-col gap-10">
          <section aria-labelledby="write-ladder" className="flex flex-col gap-3">
            <h2 id="write-ladder" className="sr-only">
              {t('labs.write.ladder')}
            </h2>
            <ol className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="flex gap-3 rounded-m border border-line bg-paper p-4"
                >
                  <span
                    aria-hidden="true"
                    className="tabular grid size-8 shrink-0 place-items-center rounded-full bg-indigo-soft font-display text-small font-semibold text-indigo"
                  >
                    {index + 1}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <h3 className="text-body font-semibold text-ink">{t(step.title)}</h3>
                    <p className="text-small text-ink-2">{t(step.body)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div>
              <Button asChild variant="secondary" size="sm">
                <Link to="/practice/write/sentences">{t('labs.write.sentences')}</Link>
              </Button>
            </div>
          </section>

          <section aria-labelledby="write-tasks" className="flex flex-col gap-3">
            <h2 id="write-tasks" className="font-display text-title-s font-semibold text-ink">
              {t('labs.write.tasks')}
            </h2>
            {loaded.data.tasks.length === 0 ? (
              <EmptyState
                icon={PenLine}
                title={t('labs.write.tasks')}
                description={t('labs.write.tasksEmpty')}
              />
            ) : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {[...loaded.data.tasks].reverse().map((task, index) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    status={loaded.data.statuses.get(task.id)}
                    lead={index === 0}
                  />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="write-frames" className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="write-frames" className="font-display text-title-s font-semibold text-ink">
                {t('labs.write.templates')}
              </h2>
              <p className="measure text-read text-ink-2">{t('labs.write.templatesLead')}</p>
            </div>
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
              {loaded.data.templates.map((task) => (
                <li key={task.id}>
                  <Panel variant="plain" padding="md" className="flex h-full flex-col gap-3">
                    <div className="flex flex-col gap-1">
                      <h3 lang="az" className="text-body font-semibold text-ink">
                        {task.titleAz}
                      </h3>
                      <p lang="az" className="text-small text-ink-2">
                        {task.promptAz}
                      </p>
                    </div>
                    <div className="mt-auto flex flex-wrap items-center gap-2">
                      <Button asChild variant="secondary" size="sm">
                        <Link to={`/lab/write/${task.id}`}>
                          {t('labs.write.openFrame')}
                          <span lang="az" className="sr-only">
                            : {task.titleAz}
                          </span>
                        </Link>
                      </Button>
                      <StatusBadge status={loaded.data.statuses.get(task.id)} />
                    </div>
                  </Panel>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </>
  );
}
