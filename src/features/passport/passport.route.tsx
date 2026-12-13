import '@/i18n/dict/passport';
import { Lock } from 'lucide-react';
import { Link } from 'react-router';
import { StampSvg } from '@/components/StampSvg';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/Progress';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { ACHIEVEMENT_GROUPS } from '@/engine/achievements';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { formatDateAz } from '@/lib/datetime';
import { ACHIEVEMENT_ICON_MAP } from './achievement-icons';
import { loadPassport, type AchievementView, type PassportPage } from './passport-data';

function Sample({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-s bg-mist px-3 py-2">
      <p className="text-caption font-medium text-ink-2">{label}</p>
      <p lang="en" className="text-read text-ink [overflow-wrap:anywhere]">
        {text}
      </p>
    </div>
  );
}

function Page({ page, lead }: { page: PassportPage; lead: boolean }) {
  const t = useT();
  const { level, stamp } = page;
  return (
    <Panel
      variant={lead ? 'stage' : 'plain'}
      padding={lead ? 'lg' : 'md'}
      role="region"
      aria-labelledby={`page-${level.id}`}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-4 sm:flex-row md:flex-row md:items-center">
        {stamp ? (
          <StampSvg
            city={level.stamp.cityAz}
            level={level.id}
            date={stamp.date}
            size={lead ? 120 : 96}
          />
        ) : (
          <div
            aria-hidden="true"
            className={cn(
              'grid shrink-0 place-items-center rounded-full border-2 border-dashed border-line-strong text-ink-2',
              lead ? 'size-[7.5rem]' : 'size-24',
            )}
          >
            <Lock size={22} />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2
            id={`page-${level.id}`}
            className={cn(
              'font-display font-semibold text-ink',
              lead ? 'text-title' : 'text-title-s',
            )}
          >
            {t('passport.level', { level: level.id })}
          </h2>
          <p className="text-read text-ink-2">{level.stamp.cityAz}</p>
          <p className="tabular text-small text-ink-2">
            {stamp
              ? `${t('passport.stamped', { date: formatDateAz(stamp.date) })}. ${t('passport.score', { percent: Math.round(stamp.score * 100) })}`
              : t('passport.notYet')}
          </p>
          <p className="tabular text-small text-ink-2">
            {t('passport.goals', { done: page.goals.done, total: page.goals.total })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {stamp ? (
            <Button asChild variant="secondary">
              <Link to={`/passport/certificate/${level.id.toLowerCase()}`}>
                {t('passport.certificate')}
              </Link>
            </Button>
          ) : page.hasCheckpoint ? (
            <Button asChild variant={lead ? 'primary' : 'secondary'}>
              <Link to={`/checkpoint/${level.id.toLowerCase()}`}>{t('passport.start')}</Link>
            </Button>
          ) : (
            <span className="text-small text-ink-2">{t('passport.soon')}</span>
          )}
        </div>
      </div>
      {page.first ? (
        <div className="grid gap-2 md:grid-cols-2">
          <Sample label={t('passport.first')} text={page.first.text} />
          {page.latest ? <Sample label={t('passport.latest')} text={page.latest.text} /> : null}
        </div>
      ) : null}
    </Panel>
  );
}

function Achievement({ view }: { view: AchievementView }) {
  const t = useT();
  const { def } = view;
  const hidden = def.secret === true && view.earnedAt === null;
  const icon = ACHIEVEMENT_ICON_MAP[def.icon as keyof typeof ACHIEVEMENT_ICON_MAP];
  const Icon = icon;
  return (
    <li className="flex gap-3 rounded-m border border-line bg-paper p-4">
      <span
        aria-hidden="true"
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-full',
          view.earnedAt ? 'bg-saffron-soft text-ink' : 'bg-mist text-ink-2',
        )}
      >
        {Icon ? <Icon size={22} /> : null}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h4 className={cn('text-body font-semibold', view.earnedAt ? 'text-ink' : 'text-ink-2')}>
          {hidden ? t('ach.secret') : def.titleAz}
        </h4>
        <p className="text-small text-ink-2">{hidden ? t('ach.secretHint') : def.descriptionAz}</p>
        {view.earnedAt ? (
          <p className="tabular text-caption text-ink-2">
            {t('ach.earned', { date: formatDateAz(view.earnedAt) })}
          </p>
        ) : view.progress && !hidden && view.progress.target > 1 ? (
          <div className="flex flex-col gap-1">
            <ProgressBar
              value={view.progress.value}
              max={view.progress.target}
              label={def.titleAz}
            />
            <p className="tabular text-caption text-ink-2">
              {t('ach.progress', {
                value: Math.floor(view.progress.value),
                target: view.progress.target,
              })}
            </p>
          </div>
        ) : null}
      </div>
    </li>
  );
}

const GROUP_KEYS: Record<(typeof ACHIEVEMENT_GROUPS)[number], DictKey> = {
  journey: 'ach.group.journey',
  words: 'ach.group.words',
  consistency: 'ach.group.consistency',
  skills: 'ach.group.skills',
  accuracy: 'ach.group.accuracy',
  sounds: 'ach.group.sounds',
  grammar: 'ach.group.grammar',
  immersion: 'ach.group.immersion',
  secret: 'ach.group.secret',
};

function Achievements({ views }: { views: readonly AchievementView[] }) {
  const t = useT();
  if (views.length === 0) return <EmptyState title={t('ach.none')} />;
  const earned = views.filter((view) => view.earnedAt !== null).length;
  return (
    <div className="flex flex-col gap-8">
      <p className="tabular text-read text-ink-2">
        {t('ach.count', { earned, total: views.length })}
      </p>
      {ACHIEVEMENT_GROUPS.map((group) => {
        const inGroup = views.filter((view) => view.def.group === group);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`ach-${group}`} className="flex flex-col gap-3">
            <h3 id={`ach-${group}`} className="text-small font-medium text-ink-2">
              {t(GROUP_KEYS[group])}
            </h3>
            <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
              {inGroup.map((view) => (
                <Achievement key={view.def.id} view={view} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const loaded = useAsync(() => loadPassport(db, content, new Date()), [db]);
  const lead =
    loaded.status === 'ready'
      ? Math.max(
          0,
          loaded.data.pages.findIndex((page) => page.stamp === null),
        )
      : 0;
  return (
    <>
      <PageHeader title={t('nav.passport')} description={t('passport.lead')} />
      {loaded.status === 'loading' ? (
        <div className="flex max-w-4xl flex-col gap-4" aria-busy="true">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : null}
      {loaded.status === 'error' ? <EmptyState title={t('passport.error')} /> : null}
      {loaded.status === 'ready' ? (
        <Tabs defaultValue="pages" className="max-w-4xl">
          <TabsList aria-label={t('nav.passport')}>
            <TabsTrigger value="pages">{t('passport.tab.pages')}</TabsTrigger>
            <TabsTrigger value="achievements">{t('passport.tab.achievements')}</TabsTrigger>
          </TabsList>
          <TabsContent value="pages" className="flex flex-col gap-4">
            {loaded.data.pages.map((page, index) => (
              <Page key={page.level.id} page={page} lead={index === lead} />
            ))}
          </TabsContent>
          <TabsContent value="achievements">
            <Achievements views={loaded.data.achievements} />
          </TabsContent>
        </Tabs>
      ) : null}
    </>
  );
}
