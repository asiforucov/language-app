import '@/i18n/dict/media';
import { ExternalLink, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { syncProgress } from '@/app/shell-sync';
import { useShellStore } from '@/app/shell-store';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field, Input } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Panel } from '@/components/ui/Panel';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { loadPreferredThemes } from '@/data/learner-themes';
import type { Resource } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { useReload } from '@/data/use-reload';
import { themeFit } from '@/engine/interests';
import { CEFR_LEVELS, type CefrLevel, type Theme } from '@/engine/taxonomy';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { formatDateAz } from '@/lib/datetime';
import {
  filterResources,
  howToUse,
  linkOf,
  LENGTHS,
  parseFilters,
  sortResources,
  type MediaFilters,
} from './media-data';
import {
  IMMERSION_KINDS,
  loadImmersion,
  logImmersion,
  MAX_ENTRY_MINUTES,
  type ImmersionKind,
} from './immersion';

const TYPE_KEYS: Record<Resource['type'], DictKey> = {
  'youtube-channel': 'media.type.youtube-channel',
  'youtube-search': 'media.type.youtube-search',
  film: 'media.type.film',
  series: 'media.type.series',
  podcast: 'media.type.podcast',
  game: 'media.type.game',
  song: 'media.type.song',
  website: 'media.type.website',
  tool: 'media.type.tool',
  book: 'media.type.book',
};

const ACCENT_KEYS: Record<Resource['accent'], DictKey> = {
  us: 'media.accent.us',
  uk: 'media.accent.uk',
  mixed: 'media.accent.mixed',
  other: 'media.accent.other',
};

const LENGTH_KEYS: Record<(typeof LENGTHS)[number], DictKey> = {
  short: 'media.length.short',
  medium: 'media.length.medium',
  long: 'media.length.long',
};

const THEME_KEYS: Record<Theme, DictKey> = {
  business: 'media.theme.business',
  music: 'media.theme.music',
  it: 'media.theme.it',
  travel: 'media.theme.travel',
  film: 'media.theme.film',
  games: 'media.theme.games',
  daily: 'media.theme.daily',
  food: 'media.theme.food',
  health: 'media.theme.health',
  money: 'media.theme.money',
  culture: 'media.theme.culture',
  study: 'media.theme.study',
  people: 'media.theme.people',
  home: 'media.theme.home',
  nature: 'media.theme.nature',
};

const METHOD_KEYS: Record<CefrLevel, DictKey> = {
  A0: 'media.method.A0',
  A1: 'media.method.A1',
  A2: 'media.method.A2',
  B1: 'media.method.B1',
  B2: 'media.method.B2',
  C1: 'media.method.C1',
};

const KIND_KEYS: Record<ImmersionKind, DictKey> = {
  video: 'media.log.kind.video',
  podcast: 'media.log.kind.podcast',
  film: 'media.log.kind.film',
  series: 'media.log.kind.series',
  game: 'media.log.kind.game',
  song: 'media.log.kind.song',
  reading: 'media.log.kind.reading',
  other: 'media.log.kind.other',
};

const LADDER: readonly DictKey[] = [
  'media.ladder.A2',
  'media.ladder.B1',
  'media.ladder.B2',
  'media.ladder.C1',
];

function ResourceRow({ resource, level }: { resource: Resource; level: CefrLevel }) {
  const t = useT();
  const how = howToUse(resource, level);
  const href = linkOf(resource);
  return (
    <li className="flex flex-col gap-2 py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-title-s font-semibold text-ink">{resource.title}</h3>
          {resource.creator ? <p className="text-small text-ink-2">{resource.creator}</p> : null}
        </div>
        <Button asChild variant="secondary" size="sm">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t('media.open')}: ${resource.title}`}
          >
            {t('media.open')}
            <ExternalLink size={16} aria-hidden="true" />
          </a>
        </Button>
      </div>
      <ul className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
        <li>
          <Badge tone="indigo">{t(TYPE_KEYS[resource.type])}</Badge>
        </li>
        <li>
          <Badge tone="neutral">{resource.levels.join(', ')}</Badge>
        </li>
        <li>
          <Badge tone="neutral">{t(ACCENT_KEYS[resource.accent])}</Badge>
        </li>
        {resource.minutes ? (
          <li>
            <Badge tone="neutral">{t('media.minutes', { minutes: resource.minutes })}</Badge>
          </li>
        ) : null}
        {resource.ageNote ? (
          <li>
            <Badge tone="brick">{resource.ageNote}</Badge>
          </li>
        ) : null}
      </ul>
      <p lang="az" className="measure text-read text-ink">
        {resource.descriptionAz}
      </p>
      {how ? (
        <details className="text-small">
          <summary className="inline-flex min-h-9 cursor-pointer items-center text-indigo underline underline-offset-4">
            {t('media.howto', { level: how.level })}
          </summary>
          <p lang="az" className="measure pt-2 text-read text-ink">
            {how.text}
          </p>
        </details>
      ) : null}
    </li>
  );
}

function Filters({
  filters,
  resources,
  onChange,
}: {
  filters: MediaFilters;
  resources: readonly Resource[];
  onChange: (patch: Partial<Record<keyof MediaFilters, string>>) => void;
}) {
  const t = useT();
  const all = t('media.filter.all');
  const types = [...new Set(resources.map((resource) => resource.type))];
  const themes = [...new Set(resources.flatMap((resource) => resource.themes))];
  const active = (['level', 'type', 'theme', 'accent', 'length'] as const).filter(
    (key) => filters[key] !== 'all',
  ).length;
  const [open] = useState(() => window.matchMedia('(min-width: 768px)').matches);
  return (
    <details open={open} className="rounded-m border border-line bg-paper p-3 md:border-0 md:bg-transparent md:p-0">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-body font-medium text-ink md:hidden">
        {t('media.filters')}
        {active > 0 ? <Badge tone="indigo">{active}</Badge> : null}
      </summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 md:mt-0 md:grid-cols-4">
        <Field label={t('media.filter.level')}>
          {(control) => (
            <Select
              {...control}
              value={filters.level}
              onValueChange={(value) => {
                onChange({ level: value });
              }}
              options={[
                { value: 'all', label: all },
                ...CEFR_LEVELS.map((level) => ({ value: level, label: level })),
              ]}
            />
          )}
        </Field>
        <Field label={t('media.filter.type')}>
          {(control) => (
            <Select
              {...control}
              value={filters.type}
              onValueChange={(value) => {
                onChange({ type: value });
              }}
              options={[
                { value: 'all', label: all },
                ...types.map((type) => ({ value: type, label: t(TYPE_KEYS[type]) })),
              ]}
            />
          )}
        </Field>
        <Field label={t('media.filter.accent')}>
          {(control) => (
            <Select
              {...control}
              value={filters.accent}
              onValueChange={(value) => {
                onChange({ accent: value });
              }}
              options={[
                { value: 'all', label: all },
                ...(['us', 'uk', 'mixed', 'other'] as const).map((accent) => ({
                  value: accent,
                  label: t(ACCENT_KEYS[accent]),
                })),
              ]}
            />
          )}
        </Field>
        <Field label={t('media.filter.length')}>
          {(control) => (
            <Select
              {...control}
              value={filters.length}
              onValueChange={(value) => {
                onChange({ length: value });
              }}
              options={[
                { value: 'all', label: all },
                ...LENGTHS.map((length) => ({ value: length, label: t(LENGTH_KEYS[length]) })),
              ]}
            />
          )}
        </Field>
      </div>
      <div
        role="group"
        aria-label={t('media.filter.topic')}
        className="-mx-3 mt-4 flex items-center gap-2 overflow-x-auto px-3 pb-1 [mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:[mask-image:none]"
      >
        <Chip
          selected={filters.theme === 'all'}
          onClick={() => {
            onChange({ theme: 'all' });
          }}
        >
          {all}
        </Chip>
        {themes.map((theme) => (
          <Chip
            key={theme}
            className="shrink-0"
            selected={filters.theme === theme}
            onClick={() => {
              onChange({ theme });
            }}
          >
            {t(THEME_KEYS[theme])}
          </Chip>
        ))}
      </div>
    </details>
  );
}

function Resources({
  resources,
  preferred,
}: {
  resources: readonly Resource[];
  preferred: ReadonlySet<string>;
}) {
  const t = useT();
  const learner = useShellStore((state) => state.level);
  const [params, setParams] = useSearchParams();
  const filters = parseFilters(params, 'all', resources);
  const shown = sortResources(
    filterResources(resources, filters),
    filters.level === 'all' ? learner : filters.level,
    preferred,
  );
  const fitting = shown.filter((resource) => themeFit(resource.themes, preferred) > 0).length;
  const viewLevel = filters.level === 'all' ? learner : filters.level;
  const change = (patch: Partial<Record<keyof MediaFilters, string>>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || (value === 'all' && key !== 'level')) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  };
  return (
    <div className="flex flex-col gap-8">
      <details className="rounded-m border border-line bg-paper p-3 lg:hidden">
        <summary className="flex min-h-11 cursor-pointer items-center text-body font-medium text-ink">
          {t('media.method.fold')}
        </summary>
        <div className="flex flex-col gap-3 pt-2">
          <p lang="az" className="text-read text-ink">
            {t(METHOD_KEYS[viewLevel])}
          </p>
          <ol className="m-0 flex list-none flex-col gap-1 p-0 text-small text-ink-2">
            {LADDER.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ol>
        </div>
      </details>
      <div className="hidden gap-4 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel variant="stage" padding="lg" className="flex flex-col gap-2">
          <h2 className="text-small font-medium text-ink-2">{t('media.method.title')}</h2>
          <p lang="az" className="measure text-read text-ink">
            {t(METHOD_KEYS[viewLevel])}
          </p>
        </Panel>
        <Panel variant="plain" padding="md" className="flex flex-col gap-2">
          <h2 className="text-small font-medium text-ink-2">{t('media.ladder.title')}</h2>
          <ol className="m-0 flex list-none flex-col gap-1 p-0 text-small text-ink">
            {LADDER.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ol>
        </Panel>
      </div>
      <Filters filters={filters} resources={resources} onChange={change} />
      <section aria-labelledby="media-results" className="flex flex-col gap-1">
        <h2 id="media-results" className="text-small font-medium text-ink-2">
          {t('media.count', { count: shown.length })}
        </h2>
        {fitting > 0 && fitting < shown.length ? (
          <p className="measure text-small text-ink-2">
            {t('media.forYou')}{' '}
            <Link
              to="/settings/learning"
              className="inline-flex min-h-6 items-center text-indigo underline underline-offset-4"
            >
              {t('media.forYou.edit')}
            </Link>
          </p>
        ) : null}
        {filters.type === 'song' || filters.type === 'all' ? (
          <p className="measure text-small text-ink-2">{t('media.songs.note')}</p>
        ) : null}
        {shown.length === 0 ? (
          <EmptyState
            title={t('media.empty')}
            action={
              <Button variant="secondary" asChild>
                <Link to="/media?level=all">{t('media.filter.reset')}</Link>
              </Button>
            }
          />
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
            {shown.map((resource) => (
              <ResourceRow key={resource.id} resource={resource} level={viewLevel} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function LogPanel() {
  const t = useT();
  const { db } = useDatabase();
  const { state, reload } = useReload(() => loadImmersion(db, new Date()), [db]);
  const [what, setWhat] = useState('');
  const [kind, setKind] = useState<ImmersionKind>('video');
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(minutes);
    if (!Number.isFinite(value) || value < 1 || value > MAX_ENTRY_MINUTES) {
      setError(true);
      return;
    }
    setError(false);
    const now = new Date();
    logImmersion(db, { what, kind, minutes: value }, now)
      .then(async ({ xp }) => {
        setWhat('');
        setMinutes('');
        showToast({
          tone: 'success',
          message:
            xp > 0
              ? `${t('media.log.saved', { minutes: Math.round(value) })}. ${t('media.log.xp', { xp })}`
              : t('media.log.saved', { minutes: Math.round(value) }),
        });
        await syncProgress(db, now);
        reload();
      })
      .catch(() => undefined);
  };
  const data = state.status === 'ready' ? state.data : null;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex flex-col gap-6">
        <Panel variant="stage" padding="lg" className="flex flex-col gap-4">
          <h2 className="font-display text-title-s font-semibold text-ink">
            {t('media.log.title')}
          </h2>
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <Field label={t('media.log.what')} hint={t('media.log.whatHint')}>
              {(control) => (
                <Input
                  {...control}
                  value={what}
                  onChange={(event) => {
                    setWhat(event.target.value);
                  }}
                  maxLength={120}
                />
              )}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('media.log.kind')}>
                {(control) => (
                  <Select
                    {...control}
                    value={kind}
                    onValueChange={(value) => {
                      setKind(IMMERSION_KINDS.find((entry) => entry === value) ?? 'other');
                    }}
                    options={IMMERSION_KINDS.map((entry) => ({
                      value: entry,
                      label: t(KIND_KEYS[entry]),
                    }))}
                  />
                )}
              </Field>
              <Field
                label={t('media.log.minutes')}
                {...(error ? { error: t('media.log.minutesError') } : {})}
              >
                {(control) => (
                  <Input
                    {...control}
                    inputMode="numeric"
                    value={minutes}
                    onChange={(event) => {
                      setMinutes(event.target.value);
                    }}
                  />
                )}
              </Field>
            </div>
            <Button type="submit" className="self-start">
              {t('media.log.save')}
            </Button>
          </form>
          <p className="measure text-small text-ink-2">{t('media.log.explain')}</p>
        </Panel>
        <Panel variant="plain" padding="md" className="flex flex-col gap-3">
          <h2 className="text-small font-medium text-ink-2">{t('media.tasks.title')}</h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {(
              [
                ['media.tasks.words', '/words/new'],
                ['media.tasks.review', '/lab/write'],
                ['media.tasks.shadow', '/lab/speak'],
                ['media.tasks.talk', '/lab/speak'],
              ] as const
            ).map(([key, to]) => (
              <li key={key}>
                <Link
                  to={to}
                  className="inline-flex min-h-11 items-center text-read text-indigo underline underline-offset-4"
                >
                  {t(key)}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel variant="plain" padding="md" className="flex flex-col gap-4">
        <dl className="m-0 grid grid-cols-3 gap-2">
          {[
            [t('media.log.today'), t('media.log.minutesValue', { minutes: data?.today ?? 0 })],
            [t('media.log.week'), t('media.log.minutesValue', { minutes: data?.week ?? 0 })],
            [
              t('media.log.total'),
              t('media.log.hoursValue', { hours: (data?.hours ?? 0).toFixed(1).replace('.', ',') }),
            ],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex flex-col gap-0.5 rounded-s bg-mist px-2 py-3 text-center"
            >
              <dd className="m-0 tabular text-body font-semibold text-ink">{value}</dd>
              <dt className="text-caption text-ink-2">{label}</dt>
            </div>
          ))}
        </dl>
        <section aria-labelledby="log-history" className="flex flex-col gap-2">
          <h3 id="log-history" className="text-small font-medium text-ink-2">
            {t('media.log.history')}
          </h3>
          {data && data.recent.length === 0 ? (
            <p className="text-read text-ink-2">{t('media.log.empty')}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
              {(data?.recent ?? []).map((row) => {
                const label =
                  row.note ??
                  t(KIND_KEYS[IMMERSION_KINDS.find((entry) => entry === row.kind) ?? 'other']);
                return (
                  <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-read text-ink">{label}</span>
                      <span className="tabular text-caption text-ink-2">
                        {formatDateAz(row.date)},{' '}
                        {t('media.log.minutesValue', { minutes: row.minutes })}
                      </span>
                    </div>
                    <IconButton
                      label={t('media.log.remove', { what: label })}
                      icon={Trash2}
                      size="sm"
                      onClick={() => {
                        if (row.id === undefined) return;
                        db.immersionLog.delete(row.id).then(reload, () => undefined);
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </Panel>
    </div>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const resources = useAsync(() => content.resources(), []);
  const preferred = useAsync(() => loadPreferredThemes(db).catch(() => new Set<string>()), [db]);
  return (
    <>
      <PageHeader title={t('nav.media')} description={t('media.lead')} />
      <Tabs defaultValue="resources" className="max-w-5xl">
        <TabsList aria-label={t('nav.media')}>
          <TabsTrigger value="resources">{t('media.tab.resources')}</TabsTrigger>
          <TabsTrigger value="log">{t('media.tab.log')}</TabsTrigger>
        </TabsList>
        <TabsContent value="resources">
          {resources.status === 'loading' || preferred.status === 'loading' ? (
            <Skeleton className="h-64 w-full" aria-busy="true" />
          ) : null}
          {resources.status === 'error' ? <EmptyState title={t('media.error')} /> : null}
          {resources.status === 'ready' && preferred.status === 'ready' ? (
            <Resources resources={resources.data} preferred={preferred.data} />
          ) : null}
        </TabsContent>
        <TabsContent value="log">
          <LogPanel />
        </TabsContent>
      </Tabs>
    </>
  );
}
