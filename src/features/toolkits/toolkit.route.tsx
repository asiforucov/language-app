import '@/i18n/dict/course';
import '@/i18n/dict/toolkits';
import { Check, Dumbbell, Plus } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { AudioControls } from '@/components/AudioControls';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import type { ToolkitPhrase, ToolkitSection } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { useReload } from '@/data/use-reload';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { addPhrasesToCards, cardedPhrases, slugOf } from './toolkit-data';

function PhraseRow({
  phrase,
  carded,
  onAdd,
}: {
  phrase: ToolkitPhrase;
  carded: boolean;
  onAdd: () => void;
}) {
  const t = useT();
  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p lang="en" className="text-read font-medium text-ink [overflow-wrap:anywhere]">
            {phrase.en}
          </p>
          <p lang="az" className="text-small text-ink-2">
            {phrase.az}
          </p>
        </div>
        <ul className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
          <li>
            <Badge tone="neutral">{phrase.level}</Badge>
          </li>
          {phrase.register === 'formal' ? (
            <li>
              <Badge tone="indigo">{t('tools.register.formal')}</Badge>
            </li>
          ) : null}
          {phrase.register === 'informal' ? (
            <li>
              <Badge tone="indigo">{t('tools.register.informal')}</Badge>
            </li>
          ) : null}
        </ul>
      </div>
      {phrase.noteAz ? (
        <p lang="az" className="measure text-small text-ink-2">
          <span className="font-medium text-ink">{t('tools.note')}: </span>
          {phrase.noteAz}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <AudioControls text={phrase.en} />
        {carded ? (
          <span className="inline-flex items-center gap-1.5 text-small font-medium text-leaf">
            <Check size={16} aria-hidden="true" />
            {t('tools.inCards')}
          </span>
        ) : (
          <Button
            variant="tertiary"
            size="sm"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={onAdd}
          >
            {t('tools.addOne')}
          </Button>
        )}
      </div>
    </li>
  );
}

function SectionView({ section }: { section: ToolkitSection }) {
  const t = useT();
  const { db } = useDatabase();
  const { state, reload } = useReload(() => cardedPhrases(db, section.phrases), [db, section.id]);
  const carded = state.status === 'ready' ? state.data : new Set<string>();
  const add = (phrases: readonly ToolkitPhrase[]) => {
    addPhrasesToCards(db, phrases, new Date())
      .then((count) => {
        showToast({
          tone: 'success',
          message: count > 0 ? t('tools.added', { count }) : t('tools.nothingNew'),
        });
        reload();
      })
      .catch(() => undefined);
  };
  return (
    <section aria-labelledby={`section-${section.id}`} className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-col gap-2">
        <h2
          id={`section-${section.id}`}
          className="font-display text-title-s font-semibold text-ink"
        >
          {section.titleAz}
        </h2>
        <p lang="az" className="measure text-read text-ink-2">
          {section.descriptionAz}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button asChild icon={<Dumbbell size={18} aria-hidden="true" />}>
            <Link to={`/practice/tools/${section.id}`}>{t('tools.practice')}</Link>
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              add(section.phrases);
            }}
          >
            {t('tools.addAll')}
          </Button>
        </div>
        <p className="tabular text-small text-ink-2">
          {t('tools.phrases', { count: section.phrases.length })}
        </p>
        {section.unitIds && section.unitIds.length > 0 ? (
          <p className="flex flex-wrap items-center gap-x-2 text-small text-ink-2">
            <span>{t('tools.units')}:</span>
            {section.unitIds.map((unit) => (
              <Link
                key={unit}
                to={`/unit/${unit}`}
                className="inline-flex min-h-6 items-center text-indigo underline underline-offset-4 pointer-coarse:min-h-11"
              >
                {t('unit.number', { number: Number(unit.slice(-2)) })}
              </Link>
            ))}
          </p>
        ) : null}
      </header>
      <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
        {section.phrases.map((phrase) => (
          <PhraseRow
            key={phrase.id}
            phrase={phrase}
            carded={carded.has(phrase.id)}
            onAdd={() => {
              add([phrase]);
            }}
          />
        ))}
      </ul>
    </section>
  );
}

export function Component() {
  const t = useT();
  const { toolkit: slug = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const loaded = useAsync(() => content.toolkits(), []);
  if (loaded.status === 'loading') {
    return (
      <>
        <PageHeader title={t('nav.tools')} />
        <Skeleton className="h-64 w-full max-w-5xl" aria-busy="true" />
      </>
    );
  }
  if (loaded.status === 'error') {
    return (
      <>
        <PageHeader title={t('nav.tools')} />
        <EmptyState title={t('tools.error')} />
      </>
    );
  }
  const all = loaded.data;
  const toolkit = all.find((candidate) => slugOf(candidate) === slug);
  if (!toolkit) {
    return (
      <>
        <PageHeader title={t('nav.tools')} description={t('tools.lead')} />
        <EmptyState
          title={all.length === 0 ? t('tools.empty') : t('tools.notFound')}
          {...(all[0]
            ? {
                action: (
                  <Button asChild>
                    <Link to={`/tools/${slugOf(all[0])}`}>{all[0].titleAz}</Link>
                  </Button>
                ),
              }
            : {})}
        />
      </>
    );
  }
  const sectionId = params.get('s');
  const section =
    toolkit.sections.find((candidate) => candidate.id === sectionId) ?? toolkit.sections[0];
  const pick = (id: string) => {
    setParams({ s: id }, { replace: true });
  };
  return (
    <>
      <PageHeader title={t('nav.tools')} description={t('tools.lead')} />
      <nav aria-label={t('tools.switcher')} className="mb-6 flex max-w-5xl flex-wrap gap-2">
        {all.map((entry) => (
          <Link
            key={entry.id}
            to={`/tools/${slugOf(entry)}`}
            aria-current={entry.id === toolkit.id ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 items-center rounded-full border px-4 text-body transition-colors fast',
              entry.id === toolkit.id
                ? 'border-indigo bg-indigo-soft font-medium text-ink'
                : 'border-line-strong bg-paper text-ink-2 hover:bg-mist hover:text-ink',
            )}
          >
            {entry.titleAz}
          </Link>
        ))}
      </nav>
      <div className="grid max-w-5xl items-start gap-8 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <aside className="flex flex-col gap-3 lg:sticky lg:top-(--topbar-h)">
          <Panel variant="plain" padding="md" className="flex flex-col gap-2">
            <h2 className="text-small font-medium text-ink-2">{toolkit.titleAz}</h2>
            <p lang="az" className="text-small text-ink-2">
              {toolkit.descriptionAz}
            </p>
          </Panel>
          <div className="lg:hidden">
            <Field label={t('tools.section')}>
              {(control) => (
                <Select
                  {...control}
                  value={section?.id ?? ''}
                  onValueChange={pick}
                  options={toolkit.sections.map((entry) => ({
                    value: entry.id,
                    label: entry.titleAz,
                  }))}
                />
              )}
            </Field>
          </div>
          <nav aria-label={t('tools.sections')} className="hidden lg:block">
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {toolkit.sections.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-current={entry.id === section?.id ? 'true' : undefined}
                    onClick={() => {
                      pick(entry.id);
                    }}
                    className={cn(
                      'flex min-h-11 w-full items-center rounded-s px-3 text-left text-body transition-colors fast',
                      entry.id === section?.id
                        ? 'bg-indigo-soft font-medium text-ink'
                        : 'text-ink-2 hover:bg-mist hover:text-ink',
                    )}
                  >
                    {entry.titleAz}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        {section ? <SectionView key={section.id} section={section} /> : null}
      </div>
    </>
  );
}
