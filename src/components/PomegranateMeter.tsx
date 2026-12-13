import { useId } from 'react';
import { Msg } from '@/i18n/Msg';
import { cn } from '@/lib/cn';

interface PomegranateMeterProps {
  count: number;
  goal: number;
  label: string;
  size?: number;
  className?: string;
}

const BODY =
  'M24 11.5c-9.4 0-15.5 7-15.5 15.2C8.5 35 14.6 41.5 24 41.5s15.5-6.5 15.5-14.8c0-8.2-6.1-15.2-15.5-15.2Z';
const CROWN = 'M17 12.5 19.5 5l4.5 5 4.5-5L31 12.5Z';
const SEEDS: readonly (readonly [number, number])[] = [
  [18, 33],
  [24, 36],
  [30, 33],
  [15, 28],
  [21, 29],
  [27, 29],
  [33, 28],
  [19, 23],
  [25, 24],
  [30, 22],
];

export function PomegranateMeter({
  count,
  goal,
  label,
  size = 96,
  className,
}: PomegranateMeterProps) {
  const clipId = `nar-fill-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const ratio = Math.min(1, Math.max(0, count / goal));
  const top = 11.5;
  const height = 30;
  const fillY = top + height * (1 - ratio);
  return (
    <div className={cn('inline-flex flex-col items-center gap-1', className)}>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={count}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
          <defs>
            <clipPath id={clipId}>
              <rect x="0" y={fillY} width="48" height={48 - fillY} />
            </clipPath>
          </defs>
          <path
            d={CROWN}
            fill="none"
            stroke="var(--nar)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d={BODY} fill="var(--mist)" stroke="var(--line-strong)" strokeWidth="1.5" />
          <g clipPath={`url(#${clipId})`}>
            <path d={BODY} fill="var(--nar)" />
            {SEEDS.map(([x, y]) => (
              <circle
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                r="1.6"
                fill="var(--paper)"
                fillOpacity="0.55"
              />
            ))}
          </g>
          <path d={BODY} fill="none" stroke="var(--nar)" strokeWidth="1.5" />
        </svg>
      </div>
      <p className="tabular font-display text-title-s font-semibold text-ink">
        <Msg k="meter.words" params={{ count }} />
      </p>
    </div>
  );
}
