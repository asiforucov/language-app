import { useId } from 'react';
import { useT } from '@/i18n/use-t';
import { formatDateNumeric } from '@/lib/datetime';
import { upperAz } from '@/lib/text';

interface StampSvgProps {
  city: string;
  level: string;
  date: string;
  size?: number;
  className?: string;
}

export function StampSvg({ city, level, date, size = 120, className }: StampSvgProps) {
  const t = useT();
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  const filterId = `stamp-ink-${raw}`;
  const arcId = `stamp-arc-${raw}`;
  const shown = formatDateNumeric(date);
  return (
    <svg
      role="img"
      aria-label={t('stamp.label', { city, date: shown })}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
    >
      <defs>
        <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            seed="4"
            result="noise"
          />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.4" />
        </filter>
        <path id={arcId} d="M 17 60 A 43 43 0 0 1 103 60" />
      </defs>
      <g
        filter={`url(#${filterId})`}
        transform="rotate(-8 60 60)"
        fill="var(--nar)"
        stroke="var(--nar)"
      >
        <circle cx="60" cy="60" r="56" fill="none" strokeWidth="3" />
        <circle cx="60" cy="60" r="50" fill="none" strokeWidth="1" />
        <circle cx="60" cy="60" r="31" fill="none" strokeWidth="1" />
        <text
          stroke="none"
          fontFamily="var(--f-display)"
          fontWeight="800"
          fontSize="11"
          letterSpacing="1.5"
          textAnchor="middle"
        >
          <textPath href={`#${arcId}`} startOffset="50%">
            {upperAz(city)}
          </textPath>
        </text>
        <text
          x="60"
          y="68"
          stroke="none"
          fontFamily="var(--f-display)"
          fontWeight="800"
          fontSize="26"
          textAnchor="middle"
        >
          {level}
        </text>
        <text
          x="60"
          y="94"
          stroke="none"
          fontFamily="var(--f-display)"
          fontWeight="600"
          fontSize="8"
          letterSpacing="0.5"
          textAnchor="middle"
        >
          {shown}
        </text>
      </g>
    </svg>
  );
}
