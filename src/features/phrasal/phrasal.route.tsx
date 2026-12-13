import '@/i18n/dict/phrasal';
import { ChevronDown, Dumbbell } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { ExampleRow } from '@/components/ExampleRow';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field, Input } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import type { PhrasalVerb } from '@/data/schemas';
import { PHRASAL_TOPICS } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { useReload } from '@/data/use-reload';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { addExamplesToCards, cardedExamples } from '../words/example-cards';
import {
  filterPhrasal,
  groupByParticle,
  particleCounts,
  type PhrasalFilter,
  type PhrasalTopic,
  type TopicFilter,
} from './phrasal-forms';

const TOPIC_KEYS: Record<PhrasalTopic, DictKey> = {
  daily: 'phrasal.topic.daily',
  business: 'phrasal.topic.business',
  it: 'phrasal.topic.it',
  travel: 'phrasal.topic.travel',
  people: 'phrasal.topic.people',
  home: 'phrasal.topic.home',
  study: 'phrasal.topic.study',
  money: 'phrasal.topic.money',
  health: 'phrasal.topic.health',
  food: 'phrasal.topic.food',
};

function parseTopic(value: string | null): TopicFilter {
  return PHRASAL_TOPICS.find((topic) => topic === value) ?? 'all';
}

function practiceHref(filter: PhrasalFilter): string {
  const params = new URLSearchParams();
  if (filter.particle !== null) params.set('particle', filter.particle);
  if (filter.topic !== 'all') params.set('topic', filter.topic);
  if (filter.query.trim() !== '') params.set('q', filter.query.trim());
  const text = params.toString();
  return text === '' ? '/practice/phrasal' : `/practice/phrasal?${text}`;
}

function PhrasalRow({
  verb,
  carded,
  onAdd,
}: {
  verb: PhrasalVerb;
  carded: boolean;
  onAdd: () => void;
}) {
  const t = useT();
  return (
    <ExampleRow
      head={
        <div className="flex min-w-0 flex-col gap-1">
          <p lang="en" className="text-read font-medium text-ink [overflow-wrap:anywhere]">
            {verb.text}
          </p>
          <ul className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
            <li>
              <Badge tone="neutral">{verb.level}</Badge>
            </li>
            <li>
              <Badge tone="indigo">
                {verb.separable ? t('phrasal.separable') : t('phrasal.inseparable')}
              </Badge>
            </li>
            <li>
              <Badge tone="neutral">{t(TOPIC_KEYS[verb.topic])}</Badge>
            </li>
          </ul>
        </div>
      }
      headAudio={{ text: verb.text, label: t('phrasal.listenVerb', { verb: verb.text }) }}
      meaningAz={verb.meaningAz}
      example={verb.example}
      exampleAudioLabel={t('phrasal.listenExample', { verb: verb.text })}
      carded={carded}
      cardedLabel={t('phrasal.inCards')}
      addLabel={t('phrasal.addOne')}
      onAdd={onAdd}
    />
  );
}

function PhrasalView({ verbs }: { verbs: readonly PhrasalVerb[] }) {
  const t = useT();
  const { db } = useDatabase();
  const [params, setParams] = useSearchParams();
  const counts = particleCounts(verbs);
  const particleParam = params.get('particle');
  const filter: PhrasalFilter = {
    particle: counts.some((entry) => entry.particle === particleParam) ? particleParam : null,
    topic: parseTopic(params.get('topic')),
    query: params.get('q') ?? '',
  };
  const visible = filterPhrasal(verbs, filter);
  const groups = groupByParticle(visible, counts);
  const { state, reload } = useReload(() => cardedExamples(db, verbs), [db, verbs]);
  const carded = state.status === 'ready' ? state.data : new Set<string>();

  const update = (next: Partial<PhrasalFilter>) => {
    const merged = { ...filter, ...next };
    const copy = new URLSearchParams(params);
    if (merged.particle === null) copy.delete('particle');
    else copy.set('particle', merged.particle);
    if (merged.topic === 'all') copy.delete('topic');
    else copy.set('topic', merged.topic);
    if (merged.query === '') copy.delete('q');
    else copy.set('q', merged.query);
    setParams(copy, { replace: true });
  };

  const add = (list: readonly PhrasalVerb[]) => {
    addExamplesToCards(db, list, new Date())
      .then((count) => {
        showToast({
          tone: 'success',
          message: count > 0 ? t('phrasal.added', { count }) : t('phrasal.nothingNew'),
        });
        reload();
      })
      .catch(() => undefined);
  };

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <Panel variant="muted" padding="md" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <Field
            label={t('phrasal.search')}
            hint={t('phrasal.searchHint')}
            className="min-w-0 flex-1 basis-64"
          >
            {(control) => (
              <Input
                {...control}
                type="search"
                autoComplete="off"
                value={filter.query}
                onChange={(event) => {
                  update({ query: event.target.value });
                }}
              />
            )}
          </Field>
          <Field label={t('phrasal.topic')} className="w-full md:w-56">
            {(control) => (
              <Select
                {...control}
                value={filter.topic}
                onValueChange={(value) => {
                  update({ topic: parseTopic(value) });
                }}
                options={[
                  { value: 'all', label: t('phrasal.all') },
                  ...PHRASAL_TOPICS.map((topic) => ({
                    value: topic,
                    label: t(TOPIC_KEYS[topic]),
                  })),
                ]}
              />
            )}
          </Field>
        </div>
        <div role="group" aria-label={t('phrasal.particle')} className="flex flex-wrap gap-2">
          <Chip
            selected={filter.particle === null}
            onClick={() => {
              update({ particle: null });
            }}
          >
            {t('phrasal.all')}
          </Chip>
          {counts.map((entry) => (
            <Chip
              key={entry.particle}
              selected={filter.particle === entry.particle}
              onClick={() => {
                update({ particle: entry.particle });
              }}
            >
              <span lang="en">{entry.particle}</span>
              <span className="tabular text-ink-3">{entry.count}</span>
            </Chip>
          ))}
        </div>
      </Panel>
      <p lang="az" className="measure text-small text-ink-2">
        {t('phrasal.legend')}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="tabular text-small text-ink-2" aria-live="polite">
          {t('phrasal.count', { count: visible.length })}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {visible.length === 0 ? (
            <Button disabled icon={<Dumbbell size={18} aria-hidden="true" />}>
              {t('phrasal.practice')}
            </Button>
          ) : (
            <Button asChild icon={<Dumbbell size={18} aria-hidden="true" />}>
              <Link to={practiceHref(filter)}>{t('phrasal.practice')}</Link>
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={visible.length === 0}
            onClick={() => {
              add(visible);
            }}
          >
            {t('phrasal.addVisible')}
          </Button>
        </div>
      </div>
      {groups.length === 0 ? (
        <EmptyState title={t('phrasal.none')} description={t('phrasal.noneBody')} />
      ) : (
        groups.map((group, index) => (
          <section
            key={group.particle}
            aria-labelledby={`particle-${group.particle}`}
            className="flex min-w-0 flex-col gap-3"
          >
            <h2
              id={`particle-${group.particle}`}
              lang="en"
              className="font-display text-title-s font-semibold text-ink"
            >
              {group.particle}
              <span className="tabular ml-2 text-small font-normal text-ink-2">
                {group.verbs.length}
              </span>
            </h2>
            <details
              open={
                index === 0 ||
                groups.length <= 2 ||
                filter.query !== '' ||
                filter.particle !== null ||
                filter.topic !== 'all'
              }
              className="group flex flex-col gap-3"
            >
              <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-s text-small font-medium text-indigo marker:hidden">
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className="transition-transform fast group-open:rotate-180"
                />
                {t('phrasal.rows')}
              </summary>
              <Panel padding="none" className="overflow-hidden">
                <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
                  {group.verbs.map((verb) => (
                    <PhrasalRow
                      key={verb.id}
                      verb={verb}
                      carded={carded.has(verb.id)}
                      onAdd={() => {
                        add([verb]);
                      }}
                    />
                  ))}
                </ul>
              </Panel>
            </details>
          </section>
        ))
      )}
    </div>
  );
}

export function Component() {
  const t = useT();
  const loaded = useAsync(() => content.phrasalVerbs(), []);
  return (
    <>
      <PageHeader title={t('phrasal.title')} description={t('phrasal.lead')} />
      {loaded.status === 'loading' ? (
        <Skeleton className="h-64 w-full max-w-5xl" aria-busy="true" />
      ) : loaded.status === 'error' ? (
        <EmptyState title={t('phrasal.error')} />
      ) : loaded.data.length === 0 ? (
        <EmptyState title={t('phrasal.empty')} />
      ) : (
        <PhrasalView verbs={loaded.data} />
      )}
    </>
  );
}
