import { Check } from 'lucide-react';
import { Panel } from '@/components/ui/Panel';
import type { SessionSummary } from '@/engine/lesson-session';
import { useT } from '@/i18n/use-t';
import { Stat } from '../lesson/LessonSummary';
import { ForecastBars, type ForecastDay } from './ForecastBars';
import type { ReviewCounts } from './review-session';

interface ReviewSummaryProps {
  summary: SessionSummary;
  xp: number;
  counts: ReviewCounts;
  forecast: readonly ForecastDay[] | null;
}

export function ReviewSummary({ summary, xp, counts, forecast }: ReviewSummaryProps) {
  const t = useT();
  const stats = [
    { label: t('summary.xp'), value: xp },
    { label: t('review.summary.fresh'), value: counts.fresh },
    { label: t('review.summary.again'), value: summary.retried },
  ].filter((stat) => stat.value > 0);
  const rest = counts.catchUp
    ? t('review.summary.catchUp')
    : counts.deferred > 0
      ? t('review.summary.more')
      : null;
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col items-center gap-5 rounded-l bg-indigo p-6 text-center text-on-indigo shadow-[0_6px_0_0_var(--indigo-active)] md:p-8">
        <span
          aria-hidden="true"
          className="grid size-16 place-items-center rounded-full bg-on-indigo text-ink"
        >
          <Check size={32} strokeWidth={2.5} />
        </span>
        <h2 className="font-display text-page font-semibold">{t('review.summary.title')}</h2>
        <div className="flex w-full flex-col items-center gap-2">
          <p className="tabular font-display text-display font-semibold">{summary.exercises}</p>
          <p className="text-read opacity-90">{t('review.summary.cards')}</p>
          <p className="tabular text-read opacity-90">
            {t('summary.accuracy', { right: summary.firstTryCorrect, total: summary.exercises })}
          </p>
          <p lang="az" className="measure pt-1 text-read opacity-95">
            {summary.accuracy >= 0.9 ? t('review.summary.strong') : t('review.summary.growth')}
          </p>
        </div>
      </section>
      {stats.length > 0 ? (
        <dl className="flex flex-wrap justify-center gap-3">
          {stats.map((stat) => (
            <Stat key={stat.label} label={stat.label} value={String(stat.value)} />
          ))}
        </dl>
      ) : null}
      {forecast ? (
        <Panel variant="plain" padding="md">
          <ForecastBars days={forecast} />
        </Panel>
      ) : null}
      {rest ? (
        <p lang="az" className="measure text-center text-read text-ink-2">
          {rest}
        </p>
      ) : null}
    </div>
  );
}
