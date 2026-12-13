import '@/i18n/dict/stats';
import { Check, Circle } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { PomegranateMeter } from '@/components/PomegranateMeter';
import { Checkbox } from '@/components/ui/Checkbox';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useReload } from '@/data/use-reload';
import { RETENTION_TARGET } from '@/engine/stats';
import { STRANDS } from '@/engine/taxonomy';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { formatDateAz, monthNameAz } from '@/lib/datetime';
import {
  DataTable,
  DueBars,
  Heatmap,
  RADAR_SKILLS,
  SKILL_KEYS,
  SkillRadar,
  STRAND_KEYS,
  StrandBars,
} from './charts';
import { ReflectionPanel } from '../reflection/ReflectionPanel';
import { Explain } from './Explain';
import { setGoal } from './goals';
import { loadStats, type StatsModel } from './stats-data';

const RANKS: readonly DictKey[] = ['rank.0', 'rank.1', 'rank.2', 'rank.3', 'rank.4', 'rank.5'];

function Section({
  id,
  title,
  explain,
  lead,
  children,
  className,
}: {
  id: string;
  title: string;
  explain: string;
  lead?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Panel
      variant="plain"
      padding="md"
      className={className}
      role="region"
      aria-labelledby={`${id}-title`}
    >
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <h2 id={`${id}-title`} className="text-title-s font-semibold text-ink">
              {title}
            </h2>
            <Explain text={explain} />
          </div>
          {lead ? <p className="text-small text-ink-2">{lead}</p> : null}
        </header>
        {children}
      </div>
    </Panel>
  );
}

function TableToggle({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <details className="text-small">
      <summary className="inline-flex min-h-9 cursor-pointer items-center text-indigo underline underline-offset-4">
        {t('stats.table.show')}
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}

function Fact({
  label,
  explain,
  value,
  note,
}: {
  label: string;
  explain: string;
  value: string;
  note?: string | undefined;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line py-2">
      <dt className="flex items-center gap-0.5 text-small text-ink-2">
        {label}
        <Explain text={explain} />
      </dt>
      <dd className="m-0 text-right">
        <span className="tabular text-body font-semibold text-ink">{value}</span>
        {note ? <span className="block text-caption text-ink-2">{note}</span> : null}
      </dd>
    </div>
  );
}

function monthlyTotals(heat: StatsModel['heat']): { key: string; minutes: number }[] {
  const totals = new Map<string, number>();
  for (const cell of heat.flat()) {
    if (cell.future) continue;
    const key = cell.date.slice(0, 7);
    totals.set(key, (totals.get(key) ?? 0) + cell.minutes);
  }
  return [...totals].map(([key, minutes]) => ({ key, minutes }));
}

function monthLabel(key: string): string {
  return `${monthNameAz(Number(key.slice(5, 7)))} ${key.slice(0, 4)}`;
}

function Overview({ stats }: { stats: StatsModel }) {
  const t = useT();
  const full = Math.floor(stats.words.known / 100);
  const inFruit = stats.words.known % 100;
  const leadByLearning = stats.words.known === 0 && stats.words.learning > 0;
  const rank = t('stats.rank', {
    level: stats.xp.level,
    rank: t(RANKS[stats.xp.rank] ?? 'rank.0'),
  });
  return (
    <Panel variant="stage" padding="lg" className="flex flex-col gap-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-center">
        <PomegranateMeter
          count={inFruit}
          goal={100}
          label={t('stats.hero.meter', { count: inFruit, goal: 100 })}
          size={120}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-1">
            <p className="tabular font-display text-display font-semibold text-ink">
              {leadByLearning ? stats.words.learning : stats.words.known}
            </p>
            <Explain text={t('stats.hero.explain')} />
          </div>
          <p className="text-read text-ink-2">
            {leadByLearning ? t('stats.hero.learning') : t('stats.hero.words')}
          </p>
          {full > 0 ? (
            <p className="tabular text-small text-ink-2">
              {t('stats.hero.fruits', { count: full })}
            </p>
          ) : null}
        </div>
      </div>
      <dl className="m-0 grid gap-x-10 md:grid-cols-2 lg:grid-cols-3">
        <Fact
          label={t('stats.fact.level')}
          explain={t('stats.fact.level.explain')}
          value={stats.level}
        />
        <Fact
          label={t('stats.fact.units')}
          explain={t('stats.fact.units.explain')}
          value={t('stats.fact.units.value', { done: stats.unitsDone, total: stats.unitsTotal })}
        />
        <Fact
          label={t('stats.fact.learning')}
          explain={t('stats.fact.learning.explain')}
          value={String(stats.words.learning)}
        />
        <Fact
          label={t('stats.fact.chunks')}
          explain={t('stats.fact.chunks.explain')}
          value={String(stats.chunks.known)}
        />
        <Fact
          label={t('stats.fact.grammar')}
          explain={t('stats.fact.grammar.explain')}
          value={String(stats.grammarMet)}
        />
        <Fact
          label={t('stats.fact.hours')}
          explain={t('stats.fact.hours.explain')}
          value={t('stats.fact.hours.value', { hours: stats.hours.toFixed(1).replace('.', ',') })}
        />
        <Fact
          label={t('stats.fact.days')}
          explain={t('stats.fact.days.explain')}
          value={String(stats.daysActive)}
        />
        <Fact
          label={t('stats.fact.xp')}
          explain={t('stats.fact.xp.explain')}
          value={String(stats.xp.total)}
          note={`${rank}. ${t('stats.fact.xp.next', { left: stats.xp.needed - stats.xp.into })}`}
        />
        <Fact
          label={t('stats.fact.streak')}
          explain={t('stats.fact.streak.explain')}
          value={String(stats.streak.current)}
          note={t('stats.fact.streak.best', { longest: stats.streak.longest })}
        />
      </dl>
    </Panel>
  );
}

function Skills({ stats }: { stats: StatsModel }) {
  const t = useT();
  const any = RADAR_SKILLS.some((skill) => (stats.skills[skill] ?? 0) > 0);
  return (
    <Section
      id="skills"
      title={t('stats.skills.title')}
      explain={t('stats.skills.explain')}
      lead={t('stats.skills.lead')}
    >
      {any ? (
        <>
          <SkillRadar values={stats.skills} />
          <TableToggle>
            <DataTable
              caption={t('stats.skills.title')}
              head={[t('stats.skills.title'), '%']}
              rows={RADAR_SKILLS.map((skill) => [
                t(SKILL_KEYS[skill]),
                Math.round((stats.skills[skill] ?? 0) * 100),
              ])}
            />
          </TableToggle>
        </>
      ) : (
        <p className="text-read text-ink-2">{t('stats.skills.empty')}</p>
      )}
    </Section>
  );
}

function Activity({ stats }: { stats: StatsModel }) {
  const t = useT();
  const months = monthlyTotals(stats.heat);
  return (
    <Section
      id="activity"
      title={t('stats.activity.title')}
      explain={t('stats.activity.explain')}
      lead={t('stats.activity.summary', { days: stats.daysActive })}
      className="lg:col-span-2"
    >
      <Heatmap weeks={stats.heat} label={t('stats.activity.summary', { days: stats.daysActive })} />
      <TableToggle>
        <DataTable
          caption={t('stats.activity.title')}
          head={[t('stats.activity.month'), t('stats.activity.minutes')]}
          rows={months.map((month) => [monthLabel(month.key), Math.round(month.minutes)])}
        />
      </TableToggle>
    </Section>
  );
}

function Strands({ stats }: { stats: StatsModel }) {
  const t = useT();
  return (
    <Section id="strands" title={t('stats.strands.title')} explain={t('stats.strands.explain')}>
      <StrandBars bars={stats.weeks} label={t('stats.strands.title')} />
      <TableToggle>
        <DataTable
          caption={t('stats.strands.title')}
          head={[
            t('stats.forecast.day'),
            ...STRANDS.map((strand) => t(STRAND_KEYS[strand])),
            t('stats.strands.total'),
          ]}
          rows={stats.weeks.map((week) => [
            t('stats.strands.week', { date: formatDateAz(week.from) }),
            ...STRANDS.map((strand) => Math.round(week.strands[strand])),
            Math.round(week.total),
          ])}
        />
      </TableToggle>
    </Section>
  );
}

function Retention({ stats }: { stats: StatsModel }) {
  const t = useT();
  const value = stats.retention.value;
  const percent = value === null ? 0 : Math.round(value * 100);
  return (
    <Section
      id="retention"
      title={t('stats.retention.title')}
      explain={t('stats.retention.explain')}
    >
      {value === null ? (
        <p className="text-read text-ink-2">{t('stats.retention.none')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="tabular font-display text-title font-semibold text-ink">
            {t('stats.retention.value', { percent })}
          </p>
          <div
            role="meter"
            aria-label={t('stats.retention.title')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="relative h-3 w-full rounded-full bg-mist"
          >
            <div className="h-full rounded-full bg-indigo" style={{ width: `${percent}%` }} />
            <div
              aria-hidden="true"
              className="absolute inset-y-[-3px] w-0.5 bg-ink"
              style={{ left: `${RETENTION_TARGET * 100}%` }}
            />
          </div>
          <p className="text-small text-ink-2">
            {t('stats.retention.target')}.{' '}
            {t('stats.retention.sample', { count: stats.retention.sample })}
          </p>
        </div>
      )}
    </Section>
  );
}

function Forecast({ stats }: { stats: StatsModel }) {
  const t = useT();
  return (
    <Section
      id="forecast"
      title={t('stats.forecast.title')}
      explain={t('stats.forecast.explain')}
      lead={t('stats.forecast.lead')}
    >
      <DueBars days={stats.forecast} label={t('stats.forecast.title')} />
      <TableToggle>
        <DataTable
          caption={t('stats.forecast.title')}
          head={[t('stats.forecast.day'), t('stats.forecast.cards')]}
          rows={stats.forecast.map((day) => [formatDateAz(day.date), day.due])}
        />
      </TableToggle>
    </Section>
  );
}

function Pace({ stats }: { stats: StatsModel }) {
  const t = useT();
  const { pace } = stats;
  let headline = pace.slow ? t('stats.pace.slow') : t('stats.pace.none');
  if (pace.next === null) headline = t('stats.pace.last');
  else if (pace.date !== null && pace.hoursLeft === 0) {
    headline = t('stats.pace.now', { level: stats.level });
  } else if (pace.date !== null) {
    headline = t('stats.pace.date', {
      level: pace.next,
      month: `${pace.date.slice(0, 4)} ${monthNameAz(Number(pace.date.slice(5, 7)))}`,
    });
  }
  return (
    <Section id="pace" title={t('stats.pace.title')} explain={t('stats.pace.explain')}>
      <p className="text-title-s font-semibold text-ink">{headline}</p>
      {pace.next !== null ? (
        <p className="tabular text-small text-ink-2">
          {t('stats.pace.left', { hours: Math.ceil(pace.hoursLeft) })}
          {pace.perDay > 0
            ? `. ${t('stats.pace.perDay', { minutes: Math.round(pace.perDay * 60) })}`
            : ''}
        </p>
      ) : null}
    </Section>
  );
}

function Goals({ stats, onChange }: { stats: StatsModel; onChange: () => void }) {
  const t = useT();
  const { db } = useDatabase();
  return (
    <Section
      id="goals"
      title={t('stats.goals.title')}
      explain={t('stats.goals.explain')}
      lead={t('stats.goals.lead')}
      className="lg:col-span-2"
    >
      <div className="grid gap-6 md:grid-cols-2">
        {stats.goals.map((entry) => (
          <section
            key={entry.level}
            aria-labelledby={`goals-${entry.level}`}
            className="flex flex-col gap-2"
          >
            <h3
              id={`goals-${entry.level}`}
              className="flex items-center gap-2 text-body font-semibold text-ink"
            >
              {t('stats.goals.level', { level: entry.level })}
              {entry.stamped ? (
                <span className="rounded-full bg-leaf-soft px-2 py-0.5 text-caption font-medium text-ink">
                  {t('stats.goals.stamped')}
                </span>
              ) : null}
            </h3>
            <ul className="m-0 flex list-none flex-col p-0">
              {entry.goals.map((goal) => (
                <li key={goal.index} className="flex min-h-11 items-start gap-3 py-2">
                  <Checkbox
                    id={`goal-${entry.level}-${goal.index}`}
                    checked={goal.done}
                    disabled={entry.stamped}
                    onCheckedChange={(checked) => {
                      setGoal(db, entry.level, goal.index, checked === true).then(
                        onChange,
                        () => undefined,
                      );
                    }}
                  />
                  <label
                    htmlFor={`goal-${entry.level}-${goal.index}`}
                    className="cursor-pointer text-read text-ink"
                  >
                    {goal.text}
                  </label>
                </li>
              ))}
            </ul>
            {entry.units.some((unit) => unit.done) ? (
              <details className="text-small">
                <summary className="inline-flex min-h-9 cursor-pointer items-center text-indigo underline underline-offset-4">
                  {t('stats.goals.units')}
                </summary>
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0 pt-2">
                  {entry.units.map((unit) => (
                    <li key={unit.unitId} className="flex items-start gap-2 text-ink-2">
                      {unit.done ? (
                        <Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-leaf" />
                      ) : (
                        <Circle
                          size={16}
                          aria-hidden="true"
                          className="mt-0.5 shrink-0 text-line-strong"
                        />
                      )}
                      <span>{unit.text}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>
        ))}
      </div>
    </Section>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { state, reload } = useReload(() => loadStats(db, content), [db]);
  return (
    <>
      <PageHeader title={t('nav.stats')} description={t('stats.lead')} />
      {state.status === 'loading' ? (
        <div className="flex max-w-5xl flex-col gap-4" aria-busy="true">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : null}
      {state.status === 'error' ? <EmptyState title={t('stats.error')} /> : null}
      {state.status === 'ready' ? (
        <div className="flex max-w-5xl flex-col gap-4">
          <Overview stats={state.data} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skills stats={state.data} />
            <Strands stats={state.data} />
            <div className="flex flex-col gap-4">
              <Retention stats={state.data} />
              <Pace stats={state.data} />
            </div>
            <Forecast stats={state.data} />
            <Activity stats={state.data} />
            <Goals stats={state.data} onChange={reload} />
          </div>
          <ReflectionPanel />
        </div>
      ) : null}
    </>
  );
}
