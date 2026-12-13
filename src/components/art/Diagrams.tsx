import '@/i18n/dict/course';
import { useT } from '@/i18n/use-t';

type Params = Record<string, unknown> | undefined;

function text(params: Params, key: string, fallback: string): string {
  const value = params?.[key];
  return typeof value === 'string' && value !== '' ? value : fallback;
}

function Box({
  x,
  width,
  label,
  caption,
  tone,
}: {
  x: number;
  width: number;
  label: string;
  caption: string;
  tone: 'a' | 'b' | 'c';
}) {
  const size = Math.max(10, Math.min(18, (width - 12) / (Math.max(1, label.length) * 0.55)));
  const fill =
    tone === 'a' ? 'var(--indigo-soft)' : tone === 'b' ? 'var(--saffron-soft)' : 'var(--leaf-soft)';
  const stroke = tone === 'a' ? 'var(--indigo)' : tone === 'b' ? 'var(--saffron)' : 'var(--leaf)';
  return (
    <g>
      <rect
        x={x}
        y="24"
        width={width}
        height="52"
        rx="10"
        fill={fill}
        stroke={stroke}
        strokeWidth="2"
      />
      <text
        x={x + width / 2}
        y="55"
        textAnchor="middle"
        fontSize={size}
        fontWeight="600"
        fill="var(--ink)"
      >
        {label}
      </text>
      <text x={x + width / 2} y="98" textAnchor="middle" fontSize="12" fill="var(--ink-2)">
        {caption}
      </text>
    </g>
  );
}

function Arrow({ x }: { x: number }) {
  return (
    <path
      d={`M${x} 50h18m-6-6l6 6-6 6`}
      fill="none"
      stroke="var(--ink-2)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function SvoRails({ params }: { params: Params }) {
  const t = useT();
  return (
    <svg
      viewBox="0 0 360 110"
      role="img"
      aria-label={t('handbook.diagram.svo')}
      className="h-auto w-full max-w-xl"
    >
      <Box
        x={6}
        width={96}
        label={text(params, 'subject', 'I')}
        caption={t('handbook.diagram.subject')}
        tone="a"
      />
      <Arrow x={106} />
      <Box
        x={130}
        width={96}
        label={text(params, 'verb', 'am')}
        caption={t('handbook.diagram.verb')}
        tone="b"
      />
      <Arrow x={230} />
      <Box
        x={254}
        width={100}
        label={text(params, 'rest', 'a developer')}
        caption={t('handbook.diagram.object')}
        tone="c"
      />
    </svg>
  );
}

export function TenseTimeline({ params }: { params: Params }) {
  const t = useT();
  const marks = Array.isArray(params?.['marks']) ? (params['marks'] as unknown[]) : [];
  return (
    <svg
      viewBox="0 0 360 110"
      role="img"
      aria-label={t('handbook.diagram.timeline')}
      className="h-auto w-full max-w-xl"
    >
      <path
        d="M20 60h320m-8-8l8 8-8 8"
        fill="none"
        stroke="var(--ink-2)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="180" y1="40" x2="180" y2="80" stroke="var(--indigo)" strokeWidth="4" />
      <text x="70" y="98" textAnchor="middle" fontSize="13" fill="var(--ink-2)">
        {t('handbook.diagram.past')}
      </text>
      <text x="180" y="98" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--indigo)">
        {t('handbook.diagram.now')}
      </text>
      <text x="290" y="98" textAnchor="middle" fontSize="13" fill="var(--ink-2)">
        {t('handbook.diagram.future')}
      </text>
      {marks.flatMap((mark, index) => {
        if (typeof mark !== 'object' || mark === null) return [];
        const at = (mark as { at?: unknown }).at;
        const label = (mark as { label?: unknown }).label;
        if (typeof at !== 'number' || typeof label !== 'string') return [];
        const x = 180 + Math.max(-2, Math.min(2, at)) * 70;
        return [
          <g key={index}>
            <circle
              cx={x}
              cy="60"
              r="7"
              fill="var(--saffron)"
              stroke="var(--ink)"
              strokeWidth="1.5"
            />
            <text x={x} y="38" textAnchor="middle" fontSize="12" fill="var(--ink)">
              {label}
            </text>
          </g>,
        ];
      })}
    </svg>
  );
}

export function InOnAt() {
  const t = useT();
  return (
    <svg
      viewBox="0 0 360 150"
      role="img"
      aria-label={t('handbook.diagram.inOnAt')}
      className="h-auto w-full max-w-xl"
    >
      <rect
        x="10"
        y="10"
        width="340"
        height="130"
        rx="16"
        fill="var(--indigo-soft)"
        stroke="var(--indigo)"
        strokeWidth="2"
      />
      <rect
        x="70"
        y="42"
        width="220"
        height="86"
        rx="12"
        fill="var(--saffron-soft)"
        stroke="var(--saffron)"
        strokeWidth="2"
      />
      <rect
        x="130"
        y="76"
        width="100"
        height="44"
        rx="8"
        fill="var(--leaf-soft)"
        stroke="var(--leaf)"
        strokeWidth="2"
      />
      <text x="180" y="32" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)">
        in
      </text>
      <text x="180" y="66" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)">
        on
      </text>
      <text x="180" y="104" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)">
        at
      </text>
    </svg>
  );
}

export function ArticleTree({ params }: { params: Params }) {
  const first = text(params, 'first', 'a / an');
  const known = text(params, 'known', 'the');
  const other = text(params, 'other', 'none');
  return (
    <svg
      viewBox="0 0 360 130"
      role="img"
      aria-label={`${first}, ${known}, ${other}`}
      className="h-auto w-full max-w-xl"
    >
      <g stroke="var(--ink-2)" strokeWidth="2" fill="none">
        <path d="M180 34v14M180 48h-110v14M180 48h110v14M180 48v14" />
      </g>
      <rect
        x="140"
        y="6"
        width="80"
        height="28"
        rx="8"
        fill="var(--paper)"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      <text x="180" y="25" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ink)">
        noun
      </text>
      <Box2 x={20} label={first} tone="var(--indigo-soft)" stroke="var(--indigo)" />
      <Box2 x={130} label={known} tone="var(--saffron-soft)" stroke="var(--saffron)" />
      <Box2 x={240} label={other} tone="var(--leaf-soft)" stroke="var(--leaf)" />
    </svg>
  );
}

function Box2({
  x,
  label,
  tone,
  stroke,
}: {
  x: number;
  label: string;
  tone: string;
  stroke: string;
}) {
  return (
    <g>
      <rect
        x={x}
        y="62"
        width="100"
        height="44"
        rx="10"
        fill={tone}
        stroke={stroke}
        strokeWidth="2"
      />
      <text x={x + 50} y="90" textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--ink)">
        {label}
      </text>
    </g>
  );
}

export function SplitDiagram({
  from,
  parts,
  label,
}: {
  from: string;
  parts: readonly string[];
  label: string;
}) {
  return (
    <svg viewBox="0 0 360 120" role="img" aria-label={label} className="h-auto w-full max-w-xl">
      <rect
        x="130"
        y="6"
        width="100"
        height="34"
        rx="9"
        fill="var(--paper)"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      <text x="180" y="29" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)">
        {from}
      </text>
      {parts.map((part, index) => {
        const x = 20 + index * (320 / parts.length);
        const width = 320 / parts.length - 16;
        return (
          <g key={part}>
            <path
              d={`M180 40v12H${x + width / 2}v14`}
              fill="none"
              stroke="var(--ink-2)"
              strokeWidth="2"
            />
            <rect
              x={x}
              y="66"
              width={width}
              height="40"
              rx="9"
              fill="var(--indigo-soft)"
              stroke="var(--indigo)"
              strokeWidth="2"
            />
            <text
              x={x + width / 2}
              y="92"
              textAnchor="middle"
              fontSize="16"
              fontWeight="600"
              fill="var(--ink)"
            >
              {part}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
