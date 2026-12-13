import '@/i18n/dict/verbs';
import { ChevronDown, Dumbbell } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { ExampleRow } from '@/components/ExampleRow';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field, Input } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import type { IrregularVerb } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { useReload } from '@/data/use-reload';
import { useT } from '@/i18n/use-t';
import {
  filterVerbs,
  groupByPattern,
  patternLabel,
  sampleTriple,
  speakable,
  type VerbGroup,
  type VerbLevelFilter,
} from './verb-forms';
import { addExamplesToCards, cardedExamples } from '../words/example-cards';

const LEVELS: readonly VerbLevelFilter[] = ['all', 'A2', 'B1'];

function parseLevel(value: string | null): VerbLevelFilter {
  return LEVELS.find((level) => level === value) ?? 'all';
}

function practiceHref(level: VerbLevelFilter, query: string, pattern?: string): string {
  const params = new URLSearchParams();
  if (level !== 'all') params.set('level', level);
  if (query.trim() !== '') params.set('q', query.trim());
  if (pattern) params.set('pattern', pattern);
  const text = params.toString();
  return text === '' ? '/practice/verbs' : `/practice/verbs?${text}`;
}

function FormTriple({ verb }: { verb: IrregularVerb }) {
  const cells = [
    { label: 'V1', main: verb.base, alt: undefined },
    { label: 'V2', main: verb.past, alt: verb.altPast },
    { label: 'V3', main: verb.participle, alt: verb.altParticiple },
  ];
  return (
    <p lang="en" className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1 md:grid md:grid-cols-3">
      {cells.map((cell) => (
        <span key={cell.label} className="flex min-w-[4rem] flex-col md:min-w-0">
          <span lang="az" className="text-caption text-ink-3">
            {cell.label}
          </span>
          <span className="text-read font-medium text-ink [overflow-wrap:break-word]">
            {cell.main}
          </span>
          {cell.alt ? (
            <span className="text-small text-ink-2 [overflow-wrap:break-word]">{cell.alt}</span>
          ) : null}
        </span>
      ))}
    </p>
  );
}

function VerbRow({
  verb,
  carded,
  onAdd,
}: {
  verb: IrregularVerb;
  carded: boolean;
  onAdd: () => void;
}) {
  const t = useT();
  return (
    <ExampleRow
      head={<FormTriple verb={verb} />}
      headAudio={{ text: speakable(verb), label: t('verbs.listenForms', { verb: verb.base }) }}
      meaningAz={verb.meaningAz}
      example={verb.example}
      exampleAudioLabel={t('verbs.listenExample', { verb: verb.base })}
      carded={carded}
      cardedLabel={t('verbs.inCards')}
      addLabel={t('verbs.addOne')}
      onAdd={onAdd}
    />
  );
}

function GroupView({
  group,
  carded,
  level,
  query,
  open,
  onAdd,
}: {
  group: VerbGroup;
  carded: ReadonlySet<string>;
  level: VerbLevelFilter;
  query: string;
  open: boolean;
  onAdd: (verbs: readonly IrregularVerb[]) => void;
}) {
  const t = useT();
  const headingId = `verb-group-${group.pattern}`;
  const named = group.pattern === 'same' || group.pattern === 'one-offs';
  const title =
    group.pattern === 'same'
      ? t('verbs.group.same')
      : group.pattern === 'one-offs'
        ? t('verbs.group.oneOffs')
        : patternLabel(group.pattern);
  const sample = group.verbs[0];
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col">
          <h2
            id={headingId}
            lang={named ? undefined : 'en'}
            className="font-display text-title-s font-semibold text-ink"
          >
            {title}
          </h2>
          <p className="tabular text-small text-ink-2">
            {sample ? (
              <>
                <span lang="en">{sampleTriple(sample)}</span>
                {' · '}
              </>
            ) : null}
            {t('verbs.count', { count: group.verbs.length })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="secondary"
            size="sm"
            icon={<Dumbbell size={16} aria-hidden="true" />}
          >
            <Link to={practiceHref(level, query, group.pattern)}>{t('verbs.practiceGroup')}</Link>
          </Button>
          <Button
            variant="tertiary"
            size="sm"
            onClick={() => {
              onAdd(group.verbs);
            }}
          >
            {t('verbs.addGroup')}
          </Button>
        </div>
      </header>
      <details open={open} className="group flex flex-col gap-3">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-s text-small font-medium text-indigo marker:hidden">
          <ChevronDown
            size={18}
            aria-hidden="true"
            className="transition-transform fast group-open:rotate-180"
          />
          {t('verbs.rows')}
        </summary>
        <Panel padding="none" className="overflow-hidden">
          <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
            {group.verbs.map((verb) => (
              <VerbRow
                key={verb.id}
                verb={verb}
                carded={carded.has(verb.id)}
                onAdd={() => {
                  onAdd([verb]);
                }}
              />
            ))}
          </ul>
        </Panel>
      </details>
    </section>
  );
}

function VerbsView({ verbs }: { verbs: readonly IrregularVerb[] }) {
  const t = useT();
  const { db } = useDatabase();
  const [params, setParams] = useSearchParams();
  const level = parseLevel(params.get('level'));
  const query = params.get('q') ?? '';
  const visible = filterVerbs(verbs, level, query);
  const groups = groupByPattern(visible);
  const { state, reload } = useReload(() => cardedExamples(db, verbs), [db, verbs]);
  const carded = state.status === 'ready' ? state.data : new Set<string>();

  const update = (next: { level?: VerbLevelFilter; q?: string }) => {
    const copy = new URLSearchParams(params);
    const nextLevel = next.level ?? level;
    const nextQuery = next.q ?? query;
    if (nextLevel === 'all') copy.delete('level');
    else copy.set('level', nextLevel);
    if (nextQuery === '') copy.delete('q');
    else copy.set('q', nextQuery);
    setParams(copy, { replace: true });
  };

  const add = (list: readonly IrregularVerb[]) => {
    addExamplesToCards(db, list, new Date())
      .then((count) => {
        showToast({
          tone: 'success',
          message: count > 0 ? t('verbs.added', { count }) : t('verbs.nothingNew'),
        });
        reload();
      })
      .catch(() => undefined);
  };

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <Panel variant="muted" padding="md" className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <Field
          label={t('verbs.search')}
          hint={t('verbs.searchHint')}
          className="min-w-0 flex-1 basis-64"
        >
          {(control) => (
            <Input
              {...control}
              type="search"
              autoComplete="off"
              value={query}
              onChange={(event) => {
                update({ q: event.target.value });
              }}
            />
          )}
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-small font-medium text-ink">{t('verbs.level')}</span>
          <SegmentedControl
            aria-label={t('verbs.level')}
            value={level}
            onValueChange={(value) => {
              update({ level: parseLevel(value) });
            }}
            options={LEVELS.map((entry) => ({
              value: entry,
              label: entry === 'all' ? t('verbs.level.all') : entry,
            }))}
          />
        </div>
        {visible.length === 0 ? (
          <Button disabled icon={<Dumbbell size={18} aria-hidden="true" />}>
            {t('verbs.practice')}
          </Button>
        ) : (
          <Button asChild icon={<Dumbbell size={18} aria-hidden="true" />}>
            <Link to={practiceHref(level, query)}>{t('verbs.practice')}</Link>
          </Button>
        )}
      </Panel>
      <p lang="az" className="measure text-small text-ink-2">
        {t('verbs.legend')}
      </p>
      <p className="tabular text-small text-ink-2" aria-live="polite">
        {t('verbs.count', { count: visible.length })}
      </p>
      {groups.length === 0 ? (
        <EmptyState title={t('verbs.none')} description={t('verbs.noneBody')} />
      ) : (
        groups.map((group, index) => (
          <GroupView
            key={group.pattern}
            group={group}
            carded={carded}
            level={level}
            query={query}
            open={index === 0 || query !== '' || groups.length <= 2}
            onAdd={add}
          />
        ))
      )}
    </div>
  );
}

export function Component() {
  const t = useT();
  const loaded = useAsync(() => content.irregularVerbs(), []);
  return (
    <>
      <PageHeader title={t('verbs.title')} description={t('verbs.lead')} />
      {loaded.status === 'loading' ? (
        <Skeleton className="h-64 w-full max-w-5xl" aria-busy="true" />
      ) : loaded.status === 'error' ? (
        <EmptyState title={t('verbs.error')} />
      ) : loaded.data.length === 0 ? (
        <EmptyState title={t('verbs.empty')} />
      ) : (
        <VerbsView verbs={loaded.data} />
      )}
    </>
  );
}
