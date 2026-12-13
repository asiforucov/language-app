import '@/i18n/dict/course';
import { Check, Play } from 'lucide-react';
import { Link } from 'react-router';
import type { UnitSummary } from '@/data/content-types';
import { lessonFraction, type UnitStatus } from '@/engine/unit-status';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';

const LESSONS = 9;
const OFFSETS = [0, 34, 54, 34, 0, -34, -54, -34] as const;
const R = 40;
const C = 2 * Math.PI * R;

interface UnitNodeProps {
  unit: UnitSummary;
  status: UnitStatus;
  lessonsDone: number;
  index: number;
  here: boolean;
}

export function UnitNode({ unit, status, lessonsDone, index, here }: UnitNodeProps) {
  const t = useT();
  const number = Number(unit.id.slice(-2));
  const fraction = status === 'done' ? 1 : lessonFraction(Array.from({ length: lessonsDone }, String), LESSONS);
  const planned = status === 'planned';
  const label = `${t('unit.number', { number })}: ${unit.titleAz}`;
  const body = (
    <span
      className={cn(
        'grid size-16 place-items-center rounded-full font-display text-title-s font-semibold shadow-[0_5px_0_0_var(--line-strong)] transition-transform fast active:translate-y-[3px] active:shadow-[0_2px_0_0_var(--line-strong)]',
        status === 'done' && 'bg-leaf text-on-leaf',
        status === 'current' && 'bg-indigo text-on-indigo',
        status === 'open' && 'bg-paper text-indigo ring-2 ring-indigo',
        planned && 'bg-mist text-ink-3 shadow-none',
      )}
    >
      {status === 'done' ? (
        <Check size={28} strokeWidth={3} aria-hidden="true" />
      ) : status === 'current' ? (
        <Play size={26} fill="currentColor" aria-hidden="true" />
      ) : (
        number
      )}
    </span>
  );
  return (
    <li
      className="flex flex-col items-center gap-1 py-2"
      style={{ transform: `translateX(${OFFSETS[index % OFFSETS.length]}px)` }}
    >
      {here ? (
        <span className="relative mb-1 rounded-m bg-indigo px-3 py-1 text-small font-semibold text-on-indigo after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-[6px] after:border-t-[7px] after:border-x-transparent after:border-t-indigo after:content-['']">
          {t('action.start')}
        </span>
      ) : null}
      <span className="relative grid size-[5.5rem] place-items-center">
        <svg viewBox="0 0 88 88" width="88" height="88" aria-hidden="true" className="pointer-events-none absolute inset-0 -rotate-90">
          <circle cx="44" cy="44" r={R} fill="none" stroke="var(--line)" strokeWidth="5" />
          {fraction > 0 ? (
            <circle
              cx="44"
              cy="44"
              r={R}
              fill="none"
              stroke={status === 'done' ? 'var(--leaf)' : 'var(--indigo)'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - fraction)}
            />
          ) : null}
        </svg>
        {planned ? (
          body
        ) : (
          <Link to={`/unit/${unit.id}`} aria-label={label} className="rounded-full">
            {body}
          </Link>
        )}
      </span>
      <span className="flex max-w-[min(15rem,calc(100vw-9rem))] flex-col items-center text-center">
        <span lang="az" className="text-body font-semibold text-ink">
          {unit.titleAz}
        </span>
        <span lang="az" className="line-clamp-2 text-small text-ink-2">
          {unit.canDoAz}
        </span>
      </span>
    </li>
  );
}
