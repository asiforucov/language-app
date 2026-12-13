import '@/i18n/dict/passport';
import { Link } from 'react-router';
import { useSfxOnMount } from '@/audio/use-sfx';
import { StampSvg } from '@/components/StampSvg';
import { Spinner } from '@/components/ui/Spinner';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { isCheckpointDetail } from './checkpoint-service';

export const SECTION_KEYS: Record<string, DictKey> = {
  listening: 'cp.section.listening',
  reading: 'cp.section.reading',
  grammar: 'cp.section.grammar',
  vocabulary: 'cp.section.vocabulary',
  writing: 'cp.section.writing',
  speaking: 'cp.section.speaking',
};

const PLAN: Record<string, { key: DictKey; to: string }> = {
  listening: { key: 'cp.plan.listening', to: '/lab/listen' },
  reading: { key: 'cp.plan.reading', to: '/lab/read' },
  grammar: { key: 'cp.plan.grammar', to: '/grammar' },
  vocabulary: { key: 'cp.plan.vocabulary', to: '/review' },
  writing: { key: 'cp.plan.writing', to: '/lab/write' },
  speaking: { key: 'cp.plan.speaking', to: '/lab/speak' },
};

export function CheckpointSummary({ detail, xp }: { detail: unknown; xp: number }) {
  const t = useT();
  useSfxOnMount(isCheckpointDetail(detail) && detail.result.passed ? 'stamp' : null);
  if (!isCheckpointDetail(detail)) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 py-10" aria-busy="true">
        <Spinner />
        <p className="text-read text-ink-2">{t('cp.result.saving')}</p>
      </div>
    );
  }
  const { result, city, level, date } = detail;
  const percent = Math.round(result.overall * 100);
  return (
    <div className="flex flex-col items-center gap-6 pb-4 text-center">
      {result.passed ? (
        <StampSvg
          city={city}
          level={level}
          date={date}
          size={168}
          className="animate-[stamp-in_var(--dur-slow)_var(--ease)]"
        />
      ) : null}
      <div className="flex flex-col items-center gap-2">
        <h2 className="font-display text-title font-semibold text-ink">
          {result.passed ? t('cp.result.passed') : t('cp.result.notYet')}
        </h2>
        <p className="tabular text-read text-ink-2">{t('cp.result.score', { percent })}</p>
        {result.passed ? (
          <p className="text-read text-ink-2">{t('cp.result.stamp', { city })}</p>
        ) : null}
        {xp > 0 ? (
          <p className="tabular text-small text-ink-2">{t('cp.result.xp', { xp })}</p>
        ) : null}
      </div>
      <section aria-labelledby="cp-parts" className="flex w-full max-w-md flex-col gap-2 text-left">
        <h3 id="cp-parts" className="text-small font-medium text-ink-2">
          {t('cp.result.parts')}
        </h3>
        <ul className="m-0 flex list-none flex-col divide-y divide-line rounded-m border border-line p-0">
          {result.sections.map((section) => {
            const key = SECTION_KEYS[section.id];
            const weak = result.weak.includes(section.id);
            return (
              <li key={section.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="flex min-w-0 flex-col">
                  <span className="text-read text-ink">{key ? t(key) : section.id}</span>
                  {section.auto ? null : (
                    <span className="text-caption text-ink-2">{t('cp.selfScored')}</span>
                  )}
                </span>
                <span
                  className={cn(
                    'tabular text-read font-semibold',
                    weak ? 'text-ink-2' : 'text-leaf',
                  )}
                >
                  {Math.round(section.score * 100)}%
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      {!result.passed && result.weak.length > 0 ? (
        <section
          aria-labelledby="cp-plan"
          className="flex w-full max-w-md flex-col gap-2 text-left"
        >
          <h3 id="cp-plan" className="text-small font-medium text-ink-2">
            {t('cp.result.plan')}
          </h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {result.weak.flatMap((id) => {
              const plan = PLAN[id];
              return plan
                ? [
                    <li key={id}>
                      <Link
                        to={plan.to}
                        className="inline-flex min-h-11 items-center text-read text-indigo underline underline-offset-4"
                      >
                        {t(plan.key)}
                      </Link>
                    </li>,
                  ]
                : [];
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
