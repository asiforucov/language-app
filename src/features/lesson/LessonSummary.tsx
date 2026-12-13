import { Check, RotateCcw } from 'lucide-react';
import type { SessionSummary } from '@/engine/lesson-session';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';

interface LessonSummaryProps {
  summary: SessionSummary;
  xp: number | null;
  bossPassed: boolean | null;
  lessonKind: string;
  highlight: { en: string; az: string } | null;
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-m border border-line bg-paper px-4 py-3">
      <dd className="tabular font-display text-title-s font-semibold text-ink">{value}</dd>
      <dt className="text-small text-ink-2">{label}</dt>
    </div>
  );
}

export function LessonSummary({
  summary,
  xp,
  bossPassed,
  lessonKind,
  highlight,
}: LessonSummaryProps) {
  const t = useT();
  const boss = lessonKind === 'boss';
  const failedBoss = boss && bossPassed === false;
  const percent = Math.round(summary.accuracy * 100);
  const graded = summary.exercises > 0;
  const stats = [
    { label: t('summary.xp'), value: xp },
    { label: t('summary.newWords'), value: summary.wordsIntroduced },
    { label: t('summary.newChunks'), value: summary.chunksIntroduced },
    { label: t('summary.retried'), value: summary.retried },
  ].filter((stat) => stat.value !== null && stat.value > 0);
  return (
    <div className="flex flex-col gap-4">
      <section
        className={cn(
          'flex flex-col items-center gap-5 rounded-l p-6 text-center md:p-8',
          failedBoss
            ? 'bg-brick text-on-brick shadow-[0_6px_0_0_var(--brick-active)]'
            : 'bg-indigo text-on-indigo shadow-[0_6px_0_0_var(--indigo-active)]',
        )}
      >
        <span
          aria-hidden="true"
          className="grid size-16 place-items-center rounded-full bg-on-indigo text-ink"
        >
          {failedBoss ? (
            <RotateCcw size={32} strokeWidth={2.5} />
          ) : (
            <Check size={32} strokeWidth={2.5} />
          )}
        </span>
        <h2 className="font-display text-page font-semibold">
          {boss
            ? failedBoss
              ? t('summary.bossTry')
              : t('summary.bossPassed')
            : t('summary.title')}
        </h2>
        {graded ? (
          <div className="flex w-full flex-col items-center gap-2">
            <p className="tabular font-display text-display font-semibold">
              {`${summary.firstTryCorrect} / ${summary.exercises}`}
            </p>
            <p className="text-read opacity-90">{t('summary.firstTry')}</p>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label={t('summary.accuracy', {
                right: summary.firstTryCorrect,
                total: summary.exercises,
              })}
              className="h-2.5 w-full max-w-xs overflow-hidden rounded-full bg-on-indigo/25"
            >
              <div className="h-full rounded-full bg-on-indigo" style={{ width: `${percent}%` }} />
            </div>
            <p lang="az" className="measure pt-1 text-read opacity-95">
              {summary.accuracy >= 0.9 ? t('summary.great') : t('summary.growth')}
            </p>
          </div>
        ) : null}
        {failedBoss ? (
          <p lang="az" className="measure text-read opacity-95">
            {t('summary.bossHelp')}
          </p>
        ) : null}
      </section>
      {stats.length > 0 ? (
        <dl className="flex flex-wrap justify-center gap-3">
          {stats.map((stat) => (
            <Stat key={stat.label} label={stat.label} value={String(stat.value)} />
          ))}
        </dl>
      ) : null}
      {highlight ? (
        <div className="flex w-full flex-col gap-1 rounded-m border border-line bg-paper p-4 text-left">
          <p className="text-small font-medium text-ink-2">{t('summary.highlight')}</p>
          <p lang="en" className="text-title-s font-semibold text-ink">
            {highlight.en}
          </p>
          <p lang="az" className="text-read text-ink-2">
            {highlight.az}
          </p>
        </div>
      ) : null}
    </div>
  );
}
