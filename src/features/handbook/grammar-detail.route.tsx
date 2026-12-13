import '@/i18n/dict/course';
import '@/i18n/dict/lesson';
import { ArrowRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useAsync } from '@/data/use-async';
import type { Exercise, GrammarPoint, RichBlock } from '@/data/schemas';
import { CEFR_LEVELS } from '@/engine/taxonomy';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { PlaybackProvider } from '../lesson/playback';
import { NoteEditor } from '../words/NoteEditor';
import { Rich } from '../lesson/steps/Rich';
import { Quiz } from './Quiz';
import { GrammarDiagram } from './GrammarDiagram';

function plain(value: string): string {
  return value.replace(/\*\*/g, '');
}

function unitOfExercise(id: string): string | null {
  const match = /^ex-(a0|a1|a2|b1|b2|c1)-(\d{2})-\d{3}$/.exec(id);
  return match ? `u-${match[1]}-${match[2]}` : null;
}

interface Loaded {
  point: GrammarPoint;
  related: GrammarPoint[];
  quiz: Exercise[];
  titles: ReadonlyMap<string, string>;
}

async function load(id: string): Promise<Loaded | null> {
  const [lists, summaries] = await Promise.all([
    Promise.all(CEFR_LEVELS.map((level) => content.grammar(level))),
    content.unitSummaries(),
  ]);
  const all = lists.flat();
  const point = all.find((candidate) => candidate.id === id);
  if (!point) return null;
  const units = [
    ...new Set(point.testYourselfIds.flatMap((exercise) => unitOfExercise(exercise) ?? [])),
  ];
  const bundles = await Promise.all(units.map((unit) => content.unit(unit)));
  const bank = new Map(
    bundles.flatMap((bundle) => bundle?.exercises ?? []).map((exercise) => [exercise.id, exercise]),
  );
  return {
    point,
    related: (point.related ?? []).flatMap(
      (other) => all.find((candidate) => candidate.id === other) ?? [],
    ),
    quiz: point.testYourselfIds.flatMap((exercise) => bank.get(exercise) ?? []),
    titles: new Map(summaries.map((summary) => [summary.id, summary.titleAz])),
  };
}

function Block({ block }: { block: RichBlock }) {
  const t = useT();
  switch (block.kind) {
    case 'p':
      return (
        <p lang="az" className="measure text-read text-ink">
          <Rich text={block.textAz} />
        </p>
      );
    case 'list':
      return (
        <ul lang="az" className="m-0 flex list-disc flex-col gap-1 pl-5 text-read text-ink">
          {block.itemsAz.map((item) => (
            <li key={item}>
              <Rich text={item} />
            </li>
          ))}
        </ul>
      );
    case 'example':
      return (
        <div className="flex flex-col gap-0.5 rounded-m bg-mist px-4 py-3">
          <p lang="en" className="text-read font-semibold text-ink">
            {block.en}
          </p>
          <p lang="az" className="text-small text-ink-2">
            {block.az}
          </p>
        </div>
      );
    case 'tip':
    case 'warning':
      return (
        <p
          lang="az"
          className={cn(
            'measure rounded-m border-l-4 px-4 py-3 text-read text-ink',
            block.kind === 'tip' ? 'border-leaf bg-leaf-soft' : 'border-brick bg-brick-soft',
          )}
        >
          <Rich text={block.textAz} />
          <span className="sr-only">
            {' '}
            {block.kind === 'tip' ? t('step.watchOut') : t('step.watchOut')}
          </span>
        </p>
      );
  }
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-display text-title-s font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Detail({ point, related, quiz, titles }: Loaded) {
  const t = useT();
  const [answer, setAnswer] = useState(false);
  const formsTable = point.forms;
  return (
    <PlaybackProvider itemKey={point.id}>
      <PageHeader
        title={point.titleAz}
        className="max-w-3xl"
        description={plain(point.summaryAz)}
        actions={
          <Button asChild variant="tertiary" size="sm">
            <Link to="/grammar">{t('handbook.back')}</Link>
          </Button>
        }
      />
      <div className="flex max-w-3xl flex-col gap-8">
        <Section id="h-discovery" title={t('handbook.discovery')}>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {point.discovery.examples.map((example) => (
              <li key={example.en} className="flex flex-col gap-0.5 rounded-m bg-mist px-4 py-3">
                <span lang="en" className="text-read font-semibold text-ink">
                  {example.en}
                </span>
                <span lang="az" className="text-small text-ink-2">
                  {example.az}
                </span>
              </li>
            ))}
          </ul>
          <p lang="az" className="text-read text-ink">
            <Rich text={point.discovery.questionAz} />
          </p>
          {answer ? (
            <p
              lang="az"
              role="status"
              className="rounded-m bg-leaf-soft px-4 py-3 text-read text-ink"
            >
              <Rich text={point.discovery.answerAz} />
            </p>
          ) : (
            <div>
              <Button
                variant="secondary"
                onClick={() => {
                  setAnswer(true);
                }}
              >
                {t('handbook.showAnswer')}
              </Button>
            </div>
          )}
        </Section>

        <Section id="h-rule" title={t('handbook.rule')}>
          {point.rule.map((block, index) => (
            <Block key={index} block={block} />
          ))}
        </Section>

        {formsTable ? (
          <Section id="h-forms" title={t('handbook.forms')}>
            <p className="text-small text-ink-2">{formsTable.caption}</p>
            <div>
              <table className="w-full table-fixed border-collapse text-left text-small md:text-body">
                <thead>
                  <tr>
                    {formsTable.columns.map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="border-b border-line-strong px-2 py-2 text-small font-medium text-ink-2"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {formsTable.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          lang="en"
                          className="border-b border-line px-2 py-2 text-ink [overflow-wrap:anywhere]"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        ) : null}

        {point.diagram && point.diagram.kind !== 'custom' ? (
          <Section id="h-diagram" title={t('handbook.diagram')}>
            <GrammarDiagram diagram={point.diagram} />
          </Section>
        ) : point.diagram ? (
          <Section id="h-diagram" title={t('handbook.diagram')}>
            <GrammarDiagram diagram={point.diagram} />
          </Section>
        ) : null}

        <Section id="h-contrast" title={t('handbook.contrast')}>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {point.azContrast.map((row) => (
              <li
                key={row.en}
                className="flex flex-col gap-1 rounded-m border border-line px-4 py-3"
              >
                <span lang="az" className="text-read text-ink">
                  {row.az}
                </span>
                <span className="flex items-center gap-2 text-ink-2">
                  <ArrowRight size={16} aria-hidden="true" />
                  <span lang="en" className="text-read font-semibold text-ink">
                    {row.en}
                  </span>
                </span>
                <span lang="az" className="text-small text-ink-2">
                  <Rich text={row.noteAz} />
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="h-errors" title={t('handbook.errors')}>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {point.commonErrors.map((error) => (
              <li
                key={error.wrong}
                className="flex flex-col gap-1 rounded-m border border-line px-4 py-3"
              >
                <span className="flex flex-wrap items-baseline gap-2">
                  <Badge tone="brick">{t('handbook.wrong')}</Badge>
                  <span lang="en" className="text-read text-ink line-through decoration-brick">
                    {error.wrong}
                  </span>
                </span>
                <span className="flex flex-wrap items-baseline gap-2">
                  <Badge tone="leaf">{t('handbook.right')}</Badge>
                  <span lang="en" className="text-read font-semibold text-ink">
                    {error.right}
                  </span>
                </span>
                <span lang="az" className="text-small text-ink-2">
                  <Rich text={error.whyAz} />
                </span>
              </li>
            ))}
          </ul>
        </Section>

        {quiz.length > 0 ? (
          <Section id="h-test" title={t('handbook.test')}>
            <Quiz exercises={quiz} />
          </Section>
        ) : null}

        {point.taughtIn.length > 0 ? (
          <Section id="h-taught" title={t('handbook.taughtIn')}>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {point.taughtIn.map((unit) => (
                <li key={unit}>
                  <Button asChild variant="secondary" size="sm">
                    <Link to={`/unit/${unit}`}>
                      {t('unit.number', { number: Number(unit.slice(-2)) })}
                      {titles.get(unit) ? `: ${titles.get(unit) ?? ''}` : ''}
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Section id="h-note" title={t('story.note')}>
          <NoteEditor itemId={point.id} />
        </Section>

        {related.length > 0 ? (
          <Section id="h-related" title={t('handbook.related')}>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {related.map((other) => (
                <li key={other.id}>
                  <Button asChild variant="secondary" size="sm">
                    <Link to={`/grammar/${other.id}`}>{other.titleAz}</Link>
                  </Button>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </div>
    </PlaybackProvider>
  );
}

export function Component() {
  const t = useT();
  const { gid = '' } = useParams();
  const loaded = useAsync(() => load(gid), [gid]);
  const key = useMemo(() => gid, [gid]);
  if (loaded.status === 'loading') return <Skeleton className="h-96 w-full max-w-3xl" />;
  if (loaded.status === 'error' || loaded.data === null) {
    return (
      <EmptyState
        fill
        display
        headingLevel={1}
        title={t('handbook.notFound')}
        description={t('handbook.notFoundBody')}
        action={
          <Button asChild>
            <Link to="/grammar">{t('handbook.back')}</Link>
          </Button>
        }
      />
    );
  }
  return <Detail key={key} {...loaded.data} />;
}

export { Panel };
