import { useT } from '@/i18n/use-t';

export function ReviewCurve() {
  const t = useT();
  return (
    <figure className="m-0 flex max-w-md flex-col gap-2">
      <svg
        viewBox="0 0 320 150"
        role="img"
        aria-label={t('help.curve.label')}
        className="h-auto w-full text-ink-2"
      >
        <line x1="20" y1="120" x2="310" y2="120" stroke="var(--line-strong)" strokeWidth="1" />
        <line x1="20" y1="10" x2="20" y2="120" stroke="var(--line-strong)" strokeWidth="1" />
        <g fill="none" stroke="var(--indigo)" strokeWidth="2.5" strokeLinecap="round">
          <path d="M20 22 C 40 62, 65 88, 92 100" />
          <path d="M92 22 C 122 48, 150 64, 172 74" />
          <path d="M172 22 C 212 36, 252 46, 300 54" />
        </g>
        <g stroke="var(--nar)" strokeWidth="1.5" strokeDasharray="3 3">
          <line x1="92" y1="100" x2="92" y2="22" />
          <line x1="172" y1="74" x2="172" y2="22" />
        </g>
        <g fill="var(--nar)">
          <circle cx="92" cy="22" r="4" />
          <circle cx="172" cy="22" r="4" />
        </g>
        <g fill="currentColor" fontSize="11">
          <text x="20" y="138" textAnchor="start">
            {t('help.curve.day', { day: 1 })}
          </text>
          <text x="92" y="138" textAnchor="middle">
            {t('help.curve.day', { day: 3 })}
          </text>
          <text x="172" y="138" textAnchor="middle">
            {t('help.curve.day', { day: 7 })}
          </text>
          <text x="300" y="138" textAnchor="end">
            {t('help.curve.day', { day: 30 })}
          </text>
          <text x="98" y="14" textAnchor="start">
            {t('help.curve.review')}
          </text>
          <text x="178" y="14" textAnchor="start">
            {t('help.curve.review')}
          </text>
          <text x="26" y="12" textAnchor="start" fontSize="10">
            {t('help.curve.memory')}
          </text>
        </g>
      </svg>
    </figure>
  );
}
