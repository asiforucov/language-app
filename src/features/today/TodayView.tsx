import '@/i18n/dict/errors';
import '@/i18n/dict/extras';
import '@/i18n/dict/games';
import '@/i18n/dict/labs';
import '@/i18n/dict/lesson';
import '@/i18n/dict/today';
import { Check, Clock, Layers, Sprout, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { NAV } from '@/app/nav';
import { useUiStore } from '@/app/ui-store';
import { AudioIconButton } from '@/components/AudioIconButton';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { formatDateAz, weekdayAz } from '@/lib/datetime';
import { ForecastBars } from '../review/ForecastBars';
import { BLOCK_META, detailOf, REASON_KEYS } from './block-meta';
import type { TodayBlock, TodayData } from './mission-service';
import { SideIdeas } from './SideIdeas';

interface TodayViewProps {
  data: TodayData;
  onShortDay: () => void;
  extra?: ReactNode;
  banner?: ReactNode;
}

function actionLabel(block: TodayBlock): DictKey {
  if (block.status === 'done') return 'action.repeat';
  if (block.payload.kind === 'lesson' && block.status === 'doing') return 'action.continue';
  return 'action.start';
}

function Phrase({ phrase }: { phrase: { en: string; az: string } }) {
  const t = useT();
  return (
    <div className="flex min-w-0 flex-col gap-0.5 py-1">
      <span className="text-small font-medium text-ink-2">{t('extras.phrase')}</span>
      <span className="flex min-w-0 items-center gap-1">
        <span lang="en" className="text-read font-medium text-ink">
          {phrase.en}
        </span>
        <AudioIconButton text={phrase.en} label={t('audio.playItem', { text: phrase.en })} />
      </span>
      <span lang="az" className="text-small text-ink-2">
        {phrase.az}
      </span>
    </div>
  );
}

function BlockRow({ block, lead }: { block: TodayBlock; lead: boolean }) {
  const t = useT();
  const meta = BLOCK_META[block.kind];
  const Icon = meta.icon;
  const finished = block.status === 'done';
  const fixTag = block.payload.kind === 'fixit' ? block.payload.tag : null;
  const phrase = block.payload.kind === 'warmup' ? block.payload.phrase : undefined;
  const detail = detailOf(block.payload);
  const title = block.titles[0];
  return (
    <li className={cn(!lead && 'border-b border-line last:border-b-0')}>
      <div
        className={cn(
          'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]',
          lead && 'rounded-m border border-indigo bg-indigo-soft',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-full',
            finished
              ? 'bg-leaf text-on-leaf'
              : lead
                ? 'bg-indigo text-on-indigo'
                : 'bg-mist text-ink-2',
          )}
        >
          {finished ? <Check size={20} strokeWidth={2.5} /> : <Icon size={20} />}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="text-body font-medium text-ink">
            {t(meta.label)}
            {finished ? <span className="sr-only"> {t('course.done')}</span> : null}
          </span>
          {phrase ? <Phrase phrase={phrase} /> : null}
          {fixTag ? (
            <span lang="az" className="text-small font-medium text-ink-2">
              {t(`tag.${fixTag}`)}
            </span>
          ) : title || detail.name || detail.text ? (
            <span className="flex flex-wrap items-center gap-x-2 text-small font-medium text-ink-2">
              {title ? (
                <span lang="az">{title}</span>
              ) : (
                <span>{detail.name ? t(detail.name) : detail.text}</span>
              )}
              {block.titles.length > 1 ? (
                <Badge tone="neutral">
                  {t('today.moreLessons', { count: block.titles.length - 1 })}
                </Badge>
              ) : detail.kind ? (
                <Badge tone="neutral">{t(detail.kind)}</Badge>
              ) : null}
            </span>
          ) : null}
          <span className="text-small text-ink-2">{t(meta.why)}</span>
        </div>
        <div className="col-start-2 flex items-center gap-3 sm:col-start-3">
          <span className="tabular text-small text-ink-2">
            {t('course.minutes', { minutes: block.minutes })}
          </span>
          <Button asChild size="sm" variant={lead ? 'primary' : 'secondary'}>
            <Link to={block.href}>{t(actionLabel(block))}</Link>
          </Button>
        </div>
      </div>
    </li>
  );
}

function Pill({ icon: Icon, tone, children }: { icon: LucideIcon; tone: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1.5 rounded-full border border-line bg-paper py-1 pr-2.5 pl-1 sm:gap-2 sm:py-1.5 sm:pr-4 sm:pl-2">
      <span aria-hidden="true" className={cn('grid size-6 place-items-center rounded-full sm:size-8', tone)}>
        <Icon className="size-3.5 sm:size-[18px]" />
      </span>
      <span className="tabular text-small font-semibold text-ink">{children}</span>
    </li>
  );
}

const FREE_TILES = [
  { item: NAV.map, tone: 'bg-indigo-soft text-indigo' },
  { item: NAV.review, tone: 'bg-leaf-soft text-leaf' },
  { item: NAV.lexicon, tone: 'bg-saffron-soft text-ink' },
  { item: NAV.grammar, tone: 'bg-indigo-soft text-indigo' },
  { item: NAV.lab, tone: 'bg-leaf-soft text-leaf' },
  { item: NAV.games, tone: 'bg-saffron-soft text-ink' },
  { item: NAV.verbs, tone: 'bg-indigo-soft text-indigo' },
  { item: NAV.media, tone: 'bg-leaf-soft text-leaf' },
] as const;

function FreeChoice() {
  const t = useT();
  return (
    <section aria-labelledby="free-title" className="flex flex-col gap-3">
      <div className="flex flex-col">
        <h2 id="free-title" className="font-display text-title-s font-semibold text-ink">
          {t('today.free')}
        </h2>
        <p className="text-small text-ink-2">{t('today.freeHint')}</p>
      </div>
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
        {FREE_TILES.map(({ item, tone }) => {
          const Icon = item.icon;
          return (
            <li key={item.id}>
              <Link
                to={item.to}
                className="flex min-h-24 flex-col items-start justify-between gap-3 rounded-m border border-line bg-paper p-3 shadow-[0_3px_0_0_var(--line)] transition-transform fast hover:bg-mist active:translate-y-0.5 active:shadow-none"
              >
                <span aria-hidden="true" className={cn('grid size-10 place-items-center rounded-s', tone)}>
                  <Icon size={22} />
                </span>
                <span className="text-body font-semibold text-ink">{t(item.label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Hero({ block }: { block: TodayBlock }) {
  const t = useT();
  const meta = BLOCK_META[block.kind];
  const Icon = meta.icon;
  const title = block.titles[0];
  const detail = detailOf(block.payload);
  const sub = title ?? (detail.name ? t(detail.name) : detail.text);
  return (
    <section
      aria-labelledby="hero-title"
      className="flex flex-col gap-5 rounded-l bg-indigo p-6 text-on-indigo shadow-[0_6px_0_0_var(--indigo-active)] md:p-8"
    >
      <div className="flex items-center gap-2 text-small font-semibold tracking-wide uppercase opacity-90">
        <Icon size={18} aria-hidden="true" />
        {t('today.next')}
        <span className="tabular ml-auto font-medium normal-case">{t('course.minutes', { minutes: block.minutes })}</span>
      </div>
      <div className="flex flex-col gap-1">
        <h2 id="hero-title" className="font-display text-title-l font-semibold">
          {t(meta.label)}
        </h2>
        {sub ? (
          <p lang={title ? 'az' : undefined} className="text-read font-medium opacity-95">
            {sub}
          </p>
        ) : null}
        <p className="text-body opacity-85">{t(meta.why)}</p>
      </div>
      <div>
        <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto sm:min-w-56">
          <Link to={block.href}>{t(actionLabel(block))}</Link>
        </Button>
      </div>
    </section>
  );
}

function reasonOf(data: TodayData): DictKey | null {
  for (const reason of data.mission.reasons) {
    const key = REASON_KEYS[reason.code];
    if (key) return key;
  }
  return null;
}

export function TodayView({ data, onShortDay, extra, banner }: TodayViewProps) {
  const t = useT();
  const quiet = useUiStore((state) => state.quiet);
  const done = Math.round(data.minutesToday);
  const lead = data.blocks.find((block) => block.status !== 'done');
  const finishedAll = data.blocks.length > 0 && lead === undefined;
  const reason = reasonOf(data);
  const moreLesson = data.next && finishedAll ? data.next : null;

  return (
    <>
      <PageHeader
        title={t('nav.today')}
        description={`${formatDateAz(data.date)}, ${weekdayAz(data.date).toLowerCase()}`}
      />
      {banner}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="mission-title" className="flex min-w-0 flex-col gap-6">
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {quiet ? null : (
              <Pill icon={Sprout} tone="bg-leaf-soft text-leaf">
                {t('today.streak.days', { days: data.streak.current })}
              </Pill>
            )}
            <Pill icon={Layers} tone="bg-indigo-soft text-indigo">
              {t('today.pill.due', { count: data.due })}
            </Pill>
            <Pill icon={Clock} tone="bg-saffron-soft text-ink">
              {t('today.pill.minutes', { done, goal: data.goalMinutes })}
            </Pill>
          </ul>
          {lead ? <Hero block={lead} /> : null}
          {data.blocks.length > 1 || (data.blocks.length === 1 && !lead) ? (
            <Panel variant="plain" padding="md" className="flex flex-col gap-3">
              <header className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="mission-title" className="font-display text-title-s font-semibold text-ink">
                  {t('today.plan')}
                </h2>
                <Button variant="tertiary" size="sm" onClick={onShortDay} title={t('today.shortHelp')}>
                  {t('today.short')}
                </Button>
              </header>
              {reason ? (
                <p lang="az" className="measure text-small text-ink-2">
                  {t(reason)}
                </p>
              ) : null}
              <ol className="m-0 flex list-none flex-col p-0">
                {data.blocks
                  .filter((block) => block.id !== lead?.id)
                  .map((block) => (
                    <BlockRow key={block.id} block={block} lead={false} />
                  ))}
              </ol>
            </Panel>
          ) : null}
          {data.blocks.length === 0 && !data.next ? (
            <EmptyState
              title={t('today.empty.title')}
              description={t('today.empty.body')}
              action={
                <Button asChild variant="secondary">
                  <Link to="/map">{t('nav.map')}</Link>
                </Button>
              }
            />
          ) : null}
          <FreeChoice />

          {finishedAll || (data.blocks.length === 0 && data.next) ? (
            <Panel variant="framed" padding="md" className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-title-s font-semibold text-ink">
                  {t('today.more.title')}
                </h2>
                <p className="text-read text-ink-2">{t('today.more.body')}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {moreLesson || data.next ? (
                  <Button asChild>
                    <Link to={`/learn/${(moreLesson ?? data.next)?.lessonId ?? ''}`}>
                      {t('summary.nextLesson')}
                    </Link>
                  </Button>
                ) : null}
                {data.due > 0 ? (
                  <Button asChild variant="secondary">
                    <Link to="/review">{t('review.summary.moreAction')}</Link>
                  </Button>
                ) : null}
                <Button asChild variant="tertiary">
                  <Link to="/map">{t('nav.map')}</Link>
                </Button>
              </div>
            </Panel>
          ) : null}
        </section>

        <aside aria-label={t('today.streak.title')} className="flex min-w-0 flex-col gap-4">
          <Panel variant="plain" padding="md" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-small font-medium text-ink-2">{t('nav.review')}</h2>
              <p className="font-display text-title-s font-semibold text-ink">
                {data.due > 0 ? t('today.due.count', { count: data.due }) : t('review.empty.title')}
              </p>
            </div>
            <ForecastBars days={data.forecast} />
            {data.due > 0 ? (
              <Button asChild variant="secondary">
                <Link to="/review">{t('today.due.start')}</Link>
              </Button>
            ) : null}
          </Panel>
          <SideIdeas side={data.side} />
          {extra}
        </aside>
      </div>
    </>
  );
}
