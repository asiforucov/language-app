import { cn } from '@/lib/cn';

interface LevelStampProps {
  level: string;
  city: string;
  earned: boolean;
  size?: number;
  className?: string;
}

export function LevelStamp({ level, city, earned, size = 72, className }: LevelStampProps) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      role="img"
      aria-label={`${city}, ${level}`}
      className={cn('shrink-0', earned ? 'text-indigo' : 'text-line-strong', className)}
      style={{ transform: earned ? 'rotate(-6deg)' : undefined }}
    >
      <circle cx="48" cy="48" r="44" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle
        cx="48"
        cy="48"
        r="38"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="3 4"
      />
      <text
        x="48"
        y="58"
        textAnchor="middle"
        fontSize="30"
        fontWeight="700"
        fill="currentColor"
        fontFamily="inherit"
      >
        {level}
      </text>
    </svg>
  );
}
