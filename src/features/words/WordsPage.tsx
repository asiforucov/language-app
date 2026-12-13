import '@/i18n/dict/words';
import { BookA, Plus, Search, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { CEFR_LEVELS, type CefrLevel } from '@/engine/taxonomy';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { ListsBar } from './ListsBar';
import { useBank } from './use-bank';
import { BAND_KEYS, BAND_TONES, KIND_KEYS, WordDetail } from './WordDetail';
import {
  filterEntries,
  hasFilters,
  mineOf,
  resolveItemId,
  sortEntries,
  type Band,
  type EntryKind,
  type Filters,
  type Flag,
  type Scope,
  type WordEntry,
} from './word-bank';

const PAGE_SIZE = 80;
const KINDS: readonly EntryKind[] = ['word', 'chunk', 'custom', 'sentence'];
const BANDS: readonly Band[] = ['new', 'learning', 'solid'];
const FLAGS: readonly Flag[] = ['starred', 'difficult'];

function pick<T extends string>(options: readonly T[], value: string | null): T | null {
  return options.find((option) => option === value) ?? null;
}

function readFilters(params: URLSearchParams, query: string): Filters {
  return {
    query,
    level: pick(CEFR_LEVELS, params.get('level')),
    kind: pick(KINDS, params.get('kind')),
    band: pick(BANDS, params.get('band')),
    flag: pick(FLAGS, params.get('flag')),
    listId: params.get('list'),
  };
}

interface WordsPageProps {
  scope: Scope;
  base: '/words' | '/dictionary';
}

function Row({
  entry,
  to,
  selected,
  onOpen,
}: {
  entry: WordEntry;
  to: string;
  selected: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  return (
    <li>
      <Link
        to={to}
        preventScrollReset
        onClick={onOpen}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'flex items-center gap-3 rounded-m border px-4 py-3 transition-colors fast',
          selected ? 'border-indigo bg-indigo-soft' : 'border-line bg-paper hover:bg-mist',
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span lang="en" title={entry.title} className="truncate text-body font-medium text-ink">
            {entry.title}
          </span>
          <span lang="az" className="truncate text-small text-ink-2">
            {entry.meaning}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {entry.starred ? (
            <Star size={16} fill="currentColor" className="text-saffron" aria-hidden="true" />
          ) : null}
          {entry.starred ? <span className="sr-only">{t('words.flag.starred')}</span> : null}
          {entry.cards.length > 0 ? (
            <Badge tone={BAND_TONES[entry.band]}>{t(BAND_KEYS[entry.band])}</Badge>
          ) : null}
          <Badge tone="indigo">{entry.level}</Badge>
        </span>
      </Link>
    </li>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="text-small font-medium text-ink-2">{label}</span>
      {children}
    </div>
  );
}

export function WordsPage({ scope, base }: WordsPageProps) {
  const t = useT();
  const { state, reload } = useBank();
  const [params, setParams] = useSearchParams();
  const { itemId: rawId } = useParams();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [paging, setPaging] = useState({ key: '', pages: 1 });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const savedScroll = useRef(0);
  const hadDetail = useRef(false);

  useEffect(() => {
    const narrow = !window.matchMedia('(min-width: 80rem)').matches;
    if (rawId !== undefined && !hadDetail.current) {
      hadDetail.current = true;
      if (narrow) window.scrollTo(0, 0);
    } else if (rawId === undefined && hadDetail.current) {
      hadDetail.current = false;
      if (narrow) window.scrollTo(0, savedScroll.current);
    }
  }, [rawId]);

  const filters = readFilters(params, query);
  const filterKey = params.toString() + '|' + query;
  const pages = paging.key === filterKey ? paging.pages : 1;

  const update = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const toggle = (key: string, current: string | null, value: string) => {
    update(key, current === value ? null : value);
  };

  const view = useMemo(() => {
    if (state.status !== 'ready') return null;
    const bank = state.data;
    const pool = scope === 'mine' ? mineOf(bank.entries) : bank.entries;
    const counts = new Map<string, number>();
    for (const entry of bank.entries) {
      for (const id of entry.listIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const levels = CEFR_LEVELS.filter((level) => pool.some((entry) => entry.level === level));
    return {
      bank,
      pool: sortEntries(pool, scope),
      byId: new Map(bank.entries.map((entry) => [entry.itemId, entry])),
      counts,
      levels,
    };
  }, [state, scope]);

  const shown = useMemo(
    () => (view ? filterEntries(view.pool, readFilters(params, query)) : []),
    [view, params, query],
  );

  const description = scope === 'mine' ? t('words.lead.mine') : t('words.lead.all');
  const title = scope === 'mine' ? t('nav.words') : t('nav.dictionary');

  if (state.status === 'loading' || !view) {
    return (
      <>
        <PageHeader title={title} description={description} />
        {state.status === 'error' ? (
          <EmptyState
            title={t('words.error.title')}
            description={t('words.error.body')}
            action={
              <Button variant="secondary" onClick={reload}>
                {t('action.retry')}
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-3" aria-busy="true">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        )}
      </>
    );
  }

  const known = new Set(view.byId.keys());
  const selectedId = rawId ? resolveItemId(rawId, known) : null;
  const selected = selectedId ? view.byId.get(selectedId) : undefined;
  const bank = view.bank;
  const backTo = { pathname: base, search: location.search };
  const linkOf = (entry: WordEntry) =>
    `${base}/${encodeURIComponent(entry.itemId)}${location.search}`;
  const visible = shown.slice(0, pages * PAGE_SIZE);
  const clear = () => {
    setQuery('');
    setParams(new URLSearchParams(), { replace: true });
  };
  const listOpen = rawId === undefined;
  const activeFilters = [filters.level, filters.kind, filters.band, filters.flag].filter(
    (value) => value !== null,
  ).length;

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        className={rawId !== undefined ? 'hidden xl:flex' : undefined}
        actions={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link to={scope === 'mine' ? '/dictionary' : '/words'}>
                {scope === 'mine' ? t('nav.dictionary') : t('nav.words')}
              </Link>
            </Button>
            <Button
              asChild
              variant="secondary"
              size="sm"
              icon={<Plus size={16} aria-hidden="true" />}
            >
              <Link to="/words/new">{t('words.add')}</Link>
            </Button>
          </>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
        <section
          aria-label={title}
          className={cn('flex min-w-0 flex-col gap-4', !listOpen && 'hidden xl:flex')}
        >
          <div className="sticky top-(--topbar-h) z-10 flex items-center gap-2 bg-paper py-2">
            <div className="relative min-w-0 flex-1">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3"
              />
              <Input
                type="search"
                aria-label={t('words.search')}
                placeholder={t('words.search')}
                value={query}
                autoComplete="off"
                className="pl-10"
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
            </div>
            <Button
              variant="secondary"
              className="md:hidden"
              aria-expanded={filtersOpen}
              aria-controls="word-filters"
              onClick={() => {
                setFiltersOpen((value) => !value);
              }}
            >
              {t('words.filters')}
              {activeFilters > 0 ? <Badge numeric>{activeFilters}</Badge> : null}
            </Button>
          </div>
          <Panel
            id="word-filters"
            variant="plain"
            padding="sm"
            className={cn('flex-col gap-3', filtersOpen ? 'flex' : 'hidden md:flex')}
          >
            <FilterGroup label={t('words.level')}>
              {view.levels.map((level: CefrLevel) => (
                <Chip
                  key={level}
                  selected={filters.level === level}
                  onClick={() => {
                    toggle('level', filters.level, level);
                  }}
                >
                  {level}
                </Chip>
              ))}
            </FilterGroup>
            <FilterGroup label={t('words.kind')}>
              {KINDS.map((kind) => (
                <Chip
                  key={kind}
                  selected={filters.kind === kind}
                  onClick={() => {
                    toggle('kind', filters.kind, kind);
                  }}
                >
                  {t(KIND_KEYS[kind])}
                </Chip>
              ))}
            </FilterGroup>
            {scope === 'mine' ? (
              <FilterGroup label={t('words.status')}>
                {BANDS.map((band) => (
                  <Chip
                    key={band}
                    selected={filters.band === band}
                    onClick={() => {
                      toggle('band', filters.band, band);
                    }}
                  >
                    {t(BAND_KEYS[band])}
                  </Chip>
                ))}
                {FLAGS.map((flag) => (
                  <Chip
                    key={flag}
                    selected={filters.flag === flag}
                    onClick={() => {
                      toggle('flag', filters.flag, flag);
                    }}
                  >
                    {t(flag === 'starred' ? 'words.flag.starred' : 'words.flag.difficult')}
                  </Chip>
                ))}
              </FilterGroup>
            ) : null}
          </Panel>

          {scope === 'mine' ? (
            <ListsBar
              lists={bank.lists}
              counts={view.counts}
              activeId={filters.listId}
              onSelect={(id) => {
                update('list', id);
              }}
              onChanged={reload}
            />
          ) : null}

          {view.pool.length === 0 ? (
            <EmptyState
              icon={BookA}
              title={t('words.empty.title')}
              description={t('words.empty.body')}
              action={
                <Button asChild variant="secondary">
                  <Link to="/map">{t('words.empty.action')}</Link>
                </Button>
              }
            />
          ) : shown.length === 0 ? (
            <EmptyState
              icon={Search}
              title={t('words.none.title')}
              description={t('words.none.body')}
              action={
                hasFilters(filters) ? (
                  <Button variant="secondary" onClick={clear}>
                    {t('words.clear')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <p role="status" className="tabular text-small text-ink-2">
                {visible.length < shown.length
                  ? t('words.showing', { shown: visible.length, total: shown.length })
                  : t('words.count', { count: shown.length })}
              </p>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {visible.map((entry) => (
                  <Row
                    key={entry.itemId}
                    entry={entry}
                    to={linkOf(entry)}
                    selected={entry.itemId === selectedId}
                    onOpen={() => {
                      savedScroll.current = window.scrollY;
                    }}
                  />
                ))}
              </ul>
              {visible.length < shown.length ? (
                <Button
                  variant="secondary"
                  className="self-center"
                  onClick={() => {
                    setPaging({ key: filterKey, pages: pages + 1 });
                  }}
                >
                  {t('words.more')}
                </Button>
              ) : null}
            </>
          )}
        </section>

        <aside
          aria-label={selected?.title ?? t('words.pick')}
          className={cn(
            'scroll-visible min-w-0 max-w-3xl xl:max-w-none xl:sticky xl:top-[calc(var(--topbar-h)+1rem)] xl:max-h-[calc(100dvh-var(--topbar-h)-2rem)] xl:overflow-y-auto',
            listOpen && 'hidden xl:block',
          )}
        >
          {selected ? (
            <WordDetail
              key={selected.itemId}
              entry={selected}
              bank={bank}
              backTo={backTo}
              onChanged={reload}
            />
          ) : rawId ? (
            <EmptyState
              icon={BookA}
              title={t('words.detail.missing')}
              description={t('words.detail.missingBody')}
              action={
                <Button asChild variant="secondary">
                  <Link to={backTo}>{t('words.back')}</Link>
                </Button>
              }
            />
          ) : (
            <Panel variant="muted" padding="lg" className="hidden xl:block">
              <p className="text-read text-ink-2">{t('words.pick')}</p>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
