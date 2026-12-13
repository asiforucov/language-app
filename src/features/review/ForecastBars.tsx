import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { weekdayAz, weekdayShortAz } from '@/lib/datetime';

export interface ForecastDay {
  date: string;
  due: number;
}

interface ForecastBarsProps {
  days: readonly ForecastDay[];
  className?: string;
}

export function ForecastBars({ days, className }: ForecastBarsProps) {
  const t = useT();
  const peak = Math.max(1, ...days.map((day) => day.due));
  return (
    <figure className={cn('flex w-full flex-col gap-3', className)}>
      <figcaption className="flex flex-col gap-0.5 text-left">
        <span className="text-small font-medium text-ink">{t('review.forecast.title')}</span>
        <span className="text-small text-ink-2">{t('review.forecast.caption')}</span>
      </figcaption>
      <ol className="m-0 grid list-none grid-cols-7 gap-1.5 p-0">
        {days.map((day, index) => {
          const name =
            index === 0
              ? t('review.forecast.today')
              : index === 1
                ? t('review.forecast.tomorrow')
                : weekdayAz(day.date);
          return (
            <li key={day.date} className="flex min-w-0 flex-col items-center gap-1">
              <span className="sr-only">
                {t('review.forecast.item', { day: name, count: day.due })}
              </span>
              <span aria-hidden="true" className="tabular text-small font-medium text-ink">
                {day.due}
              </span>
              <span aria-hidden="true" className="flex h-16 w-full items-end">
                <span
                  className={cn(
                    'w-full rounded-s transition-[height] slow',
                    day.due === 0
                      ? 'h-0.5 bg-line-strong'
                      : index === 0
                        ? 'bg-indigo'
                        : 'bg-indigo-soft shadow-[inset_0_0_0_1px_var(--indigo)]',
                  )}
                  style={day.due === 0 ? undefined : { height: `${(day.due / peak) * 100}%` }}
                />
              </span>
              <span
                aria-hidden="true"
                className={cn('text-small', index === 0 ? 'font-semibold text-ink' : 'text-ink-2')}
              >
                {weekdayShortAz(day.date)}
              </span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
