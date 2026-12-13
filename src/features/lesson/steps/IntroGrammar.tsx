import { Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Panel } from '@/components/ui/Panel';
import { StatusBanner } from '@/components/StatusBanner';
import type { RichBlock } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { useLessonEnv } from '../lesson-env';
import { Highlighted } from './Highlighted';
import { Rich } from './Rich';
import { useStepGate, type StepGate } from '../step-gate';

type Part = 'discovery' | 'rule' | 'contrast' | 'errors' | 'all';

function Block({ block }: { block: RichBlock }) {
  switch (block.kind) {
    case 'p':
      return (
        <p lang="az" className="measure text-read text-ink">
          <Rich text={block.textAz} />
        </p>
      );
    case 'list':
      return (
        <ul lang="az" className="measure ml-5 list-disc text-read text-ink">
          {block.itemsAz.map((item) => (
            <li key={item}>
              <Rich text={item} />
            </li>
          ))}
        </ul>
      );
    case 'example':
      return (
        <div className="rounded-m bg-mist p-3">
          <p lang="en" className="text-read text-ink">
            <Highlighted text={block.en} marks={block.highlight ? [block.highlight] : []} />
          </p>
          <p lang="az" className="text-small text-ink-2">
            {block.az}
          </p>
        </div>
      );
    case 'tip':
      return (
        <StatusBanner tone="info">
          <p lang="az">
            <Rich text={block.textAz} />
          </p>
        </StatusBanner>
      );
    case 'warning':
      return (
        <StatusBanner tone="almost">
          <p lang="az">
            <Rich text={block.textAz} />
          </p>
        </StatusBanner>
      );
  }
}

interface IntroGrammarProps {
  grammarId: string;
  part: Part;
}

export function IntroGrammar({ grammarId, part }: IntroGrammarProps) {
  const t = useT();
  const { ctx } = useLessonEnv();
  const [revealed, setRevealed] = useState(false);
  const point = ctx.grammar.get(grammarId);
  const asksQuestion = part === 'all' || part === 'discovery';
  const gate = useMemo<StepGate | null>(
    () =>
      asksQuestion && !revealed
        ? {
            label: 'step.grammar.show',
            run: () => {
              setRevealed(true);
            },
          }
        : null,
    [asksQuestion, revealed],
  );
  useStepGate(point ? gate : null);
  if (!point) return null;
  const show = (wanted: Exclude<Part, 'all'>) => part === 'all' || part === wanted;

  return (
    <Panel variant="stage" padding="lg" className="flex flex-col gap-6 text-left">
      <header className="flex flex-col gap-1">
        <h2 lang="az" className="font-display text-title-l font-semibold text-ink">
          {point.titleAz}
        </h2>
        <p lang="en" className="text-small text-ink-2">
          {point.titleEn}
        </p>
      </header>

      {show('discovery') ? (
        <section className="flex flex-col gap-3" aria-label={t('step.grammar.discovery')}>
          <h3 className="text-small font-medium text-ink-2">{t('step.grammar.discovery')}</h3>
          <p lang="az" className="measure text-read font-medium text-ink">
            {point.discovery.questionAz}
          </p>
          <ul className="flex flex-col gap-3">
            {point.discovery.examples.map((example) => (
              <li key={example.en} className="rounded-m bg-mist p-3">
                <p lang="en" className="text-read text-ink">
                  <Highlighted text={example.en} marks={example.highlight} />
                </p>
                <p lang="az" className="text-small text-ink-2">
                  {example.az}
                </p>
              </li>
            ))}
          </ul>
          {revealed ? (
            <StatusBanner tone="info" title={t('step.grammar.answer')}>
              <p lang="az">{point.discovery.answerAz}</p>
            </StatusBanner>
          ) : null}
        </section>
      ) : null}

      {show('rule') ? (
        <section className="flex flex-col gap-3" aria-label={t('step.grammar.rule')}>
          <h3 className="text-small font-medium text-ink-2">{t('step.grammar.rule')}</h3>
          {point.rule.map((block, index) => (
            <Block key={index} block={block} />
          ))}
          {point.forms ? (
            <div>
              <table className="w-full border-collapse text-left text-body">
                <caption className="pb-2 text-left text-small text-ink-2">
                  {point.forms.caption}
                </caption>
                <thead>
                  <tr>
                    {point.forms.columns.map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="border-b border-line-strong px-2 py-2 font-medium text-ink"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {point.forms.rows.map((row) => (
                    <tr key={row.join('|')}>
                      {row.map((cell, index) => (
                        <td
                          key={`${cell}-${index}`}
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
          ) : null}
        </section>
      ) : null}

      {show('contrast') && point.azContrast.length > 0 ? (
        <section className="flex flex-col gap-3" aria-label={t('step.grammar.contrast')}>
          <h3 className="text-small font-medium text-ink-2">{t('step.grammar.contrast')}</h3>
          <ul className="flex flex-col gap-3">
            {point.azContrast.map((row) => (
              <li key={row.az} className="rounded-m border border-line p-3">
                <p lang="az" className="text-read text-ink">
                  {row.az}
                </p>
                <p lang="en" className="text-read font-semibold text-ink">
                  {row.en}
                </p>
                <p lang="az" className="text-small text-ink-2">
                  {row.noteAz}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {show('errors') && point.commonErrors.length > 0 ? (
        <section className="flex flex-col gap-3" aria-label={t('step.grammar.errors')}>
          <h3 className="text-small font-medium text-ink-2">{t('step.grammar.errors')}</h3>
          <ul className="flex flex-col gap-3">
            {point.commonErrors.map((row) => (
              <li key={row.wrong} className="flex flex-col gap-1 rounded-m border border-line p-3">
                <p lang="en" className="flex items-center gap-2 text-read text-ink">
                  <X
                    size={18}
                    strokeWidth={2.5}
                    aria-hidden="true"
                    className="shrink-0 text-brick"
                  />
                  <span className="line-through decoration-brick">{row.wrong}</span>
                  <span className="sr-only">{t('step.grammar.wrong')}</span>
                </p>
                <p lang="en" className="flex items-center gap-2 text-read font-semibold text-ink">
                  <Check
                    size={18}
                    strokeWidth={2.5}
                    aria-hidden="true"
                    className="shrink-0 text-leaf"
                  />
                  <span>{row.right}</span>
                  <span className="sr-only">{t('step.grammar.right')}</span>
                </p>
                <p lang="az" className="text-small text-ink-2">
                  {row.whyAz}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Panel>
  );
}
