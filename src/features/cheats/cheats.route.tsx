import '@/i18n/dict/cheats';
import '@/i18n/dict/phrasal';
import '@/i18n/dict/verbs';
import { Printer } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import type { GrammarPoint, IrregularVerb, PhrasalVerb, Toolkit } from '@/data/schemas';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { usePrintLight } from '@/lib/use-print-light';
import { groupByParticle, particleCounts } from '../phrasal/phrasal-forms';
import { groupByPattern, patternLabel } from '../verbs/verb-forms';
import { loadGrammarSheet, parseSheet, pickSection, SHEETS, type SheetId } from './cheats-data';

const sheetClass =
  'flex min-w-0 flex-col gap-5 print:max-w-none print:gap-3 print:border-0 print:p-0 print:text-[10pt]';
const columnsClass = 'gap-x-8 md:columns-2 print:columns-2';
const blockClass = 'mb-5 break-inside-avoid print:mb-3';

function SheetHead({ title, lead }: { title: string; lead: string }) {
  const t = useT();
  return (
    <header className="flex flex-col gap-1 border-b border-line pb-3">
      <p className="text-caption font-medium text-ink-3">{t('cheats.brand')}</p>
      <h2 className="font-display text-title font-semibold text-ink">{title}</h2>
      <p lang="az" className="text-small text-ink-2">
        {lead}
      </p>
    </header>
  );
}

function GrammarSheet({ points }: { points: readonly GrammarPoint[] }) {
  const t = useT();
  return (
    <>
      <SheetHead title={t('cheats.sheet.grammar')} lead={t('cheats.grammar.lead')} />
      <div className={columnsClass}>
        {points.map((point) => (
          <article key={point.id} className={blockClass}>
            <h3 className="flex flex-wrap items-center gap-x-2 text-body font-semibold text-ink">
              <span lang="az">{point.titleAz}</span>
              <Badge tone="neutral">{point.cefr}</Badge>
            </h3>
            <p lang="en" className="text-small text-ink-2">
              {point.titleEn}
            </p>
            <p lang="az" className="mt-1 text-small text-ink">
              {point.summaryAz}
            </p>
            {point.forms ? (
              <table className="mt-2 w-full table-fixed border-collapse text-small">
                <caption className="pb-1 text-left text-caption text-ink-2">
                  {point.forms.caption}
                </caption>
                <thead>
                  <tr>
                    {point.forms.columns.map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="border-b border-line-strong px-2 py-1 text-left font-medium text-ink [overflow-wrap:anywhere]"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {point.forms.rows.map((row, index) => (
                    <tr key={`${point.id}-row-${index}`}>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={`${point.id}-${index}-${cellIndex}`}
                          className="border-b border-line px-2 py-1 text-ink [overflow-wrap:anywhere]"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
              {point.discovery.examples.slice(0, 2).map((example) => (
                <li key={example.en} className="text-small">
                  <span lang="en" className="font-medium text-ink">
                    {example.en}
                  </span>
                  <span lang="az" className="block text-ink-2">
                    {example.az}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </>
  );
}

function VerbsSheet({ verbs }: { verbs: readonly IrregularVerb[] }) {
  const t = useT();
  return (
    <>
      <SheetHead title={t('cheats.sheet.verbs')} lead={t('cheats.verbs.lead')} />
      <div className={columnsClass}>
        {groupByPattern(verbs).map((group) => (
          <section key={group.pattern} className={blockClass}>
            <h3
              lang={group.pattern === 'same' || group.pattern === 'one-offs' ? undefined : 'en'}
              className="border-b border-line-strong pb-1 text-small font-semibold text-ink"
            >
              {group.pattern === 'same'
                ? t('verbs.group.same')
                : group.pattern === 'one-offs'
                  ? t('verbs.group.oneOffs')
                  : patternLabel(group.pattern)}
            </h3>
            <table className="w-full table-fixed border-collapse text-small">
              <thead className="sr-only">
                <tr>
                  <th scope="col">V1</th>
                  <th scope="col">V2</th>
                  <th scope="col">V3</th>
                  <th scope="col">{t('verbs.title')}</th>
                </tr>
              </thead>
              <tbody>
                {group.verbs.map((verb) => (
                  <tr key={verb.id} className="border-b border-line">
                    <td lang="en" className="py-1 pr-2 font-medium text-ink">
                      {verb.base}
                    </td>
                    <td lang="en" className="py-1 pr-2 text-ink [overflow-wrap:anywhere]">
                      {verb.past}
                      {verb.altPast ? ` / ${verb.altPast}` : ''}
                    </td>
                    <td lang="en" className="py-1 pr-2 text-ink [overflow-wrap:anywhere]">
                      {verb.participle}
                      {verb.altParticiple ? ` / ${verb.altParticiple}` : ''}
                    </td>
                    <td lang="az" className="py-1 text-ink-2 [overflow-wrap:anywhere]">
                      {verb.meaningAz}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </>
  );
}

function PhrasalSheet({ verbs }: { verbs: readonly PhrasalVerb[] }) {
  const t = useT();
  const groups = groupByParticle(verbs, particleCounts(verbs));
  return (
    <>
      <SheetHead title={t('cheats.sheet.phrasal')} lead={t('cheats.phrasal.lead')} />
      <div className={columnsClass}>
        {groups.map((group) => (
          <section key={group.particle} className={blockClass}>
            <h3
              lang="en"
              className="border-b border-line-strong pb-1 text-small font-semibold text-ink"
            >
              {group.particle}
            </h3>
            <ul className="m-0 flex list-none flex-col p-0">
              {group.verbs.map((verb) => (
                <li
                  key={verb.id}
                  className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-3 border-b border-line py-1 text-small"
                >
                  <span lang="en" className="font-medium text-ink [overflow-wrap:anywhere]">
                    {verb.text}
                  </span>
                  <span lang="az" className="text-ink-2 [overflow-wrap:anywhere]">
                    {verb.meaningAz}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

function PhrasesSheet({ toolkits }: { toolkits: readonly Toolkit[] }) {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const picked = pickSection(toolkits, params.get('tk'), params.get('s'));
  if (!picked) return <EmptyState title={t('cheats.empty')} />;
  const { toolkit, section } = picked;
  const choose = (next: { tk?: string; s?: string }) => {
    const copy = new URLSearchParams(params);
    copy.set('sheet', 'phrases');
    if (next.tk !== undefined) {
      copy.set('tk', next.tk);
      copy.delete('s');
    }
    if (next.s !== undefined) copy.set('s', next.s);
    setParams(copy, { replace: true });
  };
  return (
    <>
      <div className="flex flex-wrap gap-4 print:hidden">
        <Field label={t('cheats.phrases.toolkit')} className="w-full md:w-64">
          {(control) => (
            <Select
              {...control}
              value={toolkit.id}
              onValueChange={(value) => {
                choose({ tk: value });
              }}
              options={toolkits.map((entry) => ({ value: entry.id, label: entry.titleAz }))}
            />
          )}
        </Field>
        <Field label={t('cheats.phrases.section')} className="w-full md:w-72">
          {(control) => (
            <Select
              {...control}
              value={section.id}
              onValueChange={(value) => {
                choose({ s: value });
              }}
              options={toolkit.sections.map((entry) => ({
                value: entry.id,
                label: entry.titleAz,
              }))}
            />
          )}
        </Field>
      </div>
      <SheetHead title={section.titleAz} lead={t('cheats.phrases.lead')} />
      <ul className={`m-0 list-none p-0 ${columnsClass}`}>
        {section.phrases.map((phrase) => (
          <li key={phrase.id} className={`${blockClass} text-small`}>
            <span lang="en" className="block font-medium text-ink [overflow-wrap:anywhere]">
              {phrase.en}
            </span>
            <span lang="az" className="block text-ink-2">
              {phrase.az}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function SheetBody({ sheet }: { sheet: SheetId }) {
  const t = useT();
  const loaded = useAsync(async () => {
    if (sheet === 'grammar') return { sheet, grammar: await loadGrammarSheet(content) } as const;
    if (sheet === 'verbs') return { sheet, verbs: await content.irregularVerbs() } as const;
    if (sheet === 'phrasal') return { sheet, phrasal: await content.phrasalVerbs() } as const;
    return { sheet, toolkits: await content.toolkits() } as const;
  }, [sheet]);
  if (loaded.status === 'loading') return <Skeleton className="h-64 w-full" aria-busy="true" />;
  if (loaded.status === 'error') return <EmptyState title={t('cheats.error')} />;
  const data = loaded.data;
  if (data.sheet === 'grammar') {
    return data.grammar.length === 0 ? (
      <EmptyState title={t('cheats.empty')} />
    ) : (
      <GrammarSheet points={data.grammar} />
    );
  }
  if (data.sheet === 'verbs') {
    return data.verbs.length === 0 ? (
      <EmptyState title={t('cheats.empty')} />
    ) : (
      <VerbsSheet verbs={data.verbs} />
    );
  }
  if (data.sheet === 'phrasal') {
    return data.phrasal.length === 0 ? (
      <EmptyState title={t('cheats.empty')} />
    ) : (
      <PhrasalSheet verbs={data.phrasal} />
    );
  }
  return data.toolkits.length === 0 ? (
    <EmptyState title={t('cheats.empty')} />
  ) : (
    <PhrasesSheet toolkits={data.toolkits} />
  );
}

export function Component() {
  const t = useT();
  usePrintLight();
  const [params, setParams] = useSearchParams();
  const sheet = parseSheet(params.get('sheet'));
  return (
    <>
      <PageHeader
        title={t('cheats.title')}
        description={t('cheats.lead')}
        className="print:hidden"
        actions={
          <Button
            variant="secondary"
            icon={<Printer size={18} aria-hidden="true" />}
            onClick={() => {
              window.print();
            }}
          >
            {t('cheats.print')}
          </Button>
        }
      />
      <div className="mb-6 max-w-5xl print:hidden">
        <SegmentedControl
          aria-label={t('cheats.switcher')}
          value={sheet}
          onValueChange={(value) => {
            setParams({ sheet: parseSheet(value) }, { replace: true });
          }}
          options={SHEETS.map((entry) => ({ value: entry, label: t(`cheats.sheet.${entry}`) }))}
        />
      </div>
      <Panel padding="md" className="max-w-5xl print:max-w-none print:border-0 print:p-0">
        <div className={sheetClass}>
          <SheetBody key={sheet} sheet={sheet} />
        </div>
      </Panel>
    </>
  );
}
