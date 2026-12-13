import type { Articulation, LipShape } from './sounds';

const FLOOR = 104;

function lips(shape: LipShape) {
  const reach = shape === 'round' ? 14 : shape === 'spread' ? 24 : 20;
  const gap = shape === 'round' ? 22 : shape === 'spread' ? 36 : 30;
  const upper = 62 - gap / 2;
  const lower = 62 + gap / 2;
  return { reach, upper, lower };
}

interface MouthDiagramProps {
  articulation: Articulation;
  label: string;
}

export function MouthDiagram({ articulation, label }: MouthDiagramProps) {
  const { tip, top, back, voiced, nasal, air } = articulation;
  const shape = lips(articulation.lips);
  const tongue = `M 140 ${FLOOR} C ${back[0]} ${back[1]}, ${top[0]} ${top[1]}, ${tip[0]} ${tip[1]} L 46 ${FLOOR} Z`;
  return (
    <svg
      viewBox="-16 0 216 140"
      role="img"
      aria-label={label}
      className="h-auto w-full max-w-72 text-ink"
      fill="none"
    >
      <path d="M 34 50 C 60 34, 112 30, 150 54 L 150 100" stroke="currentColor" strokeWidth="2" />
      <path
        d={nasal ? 'M 150 56 C 160 48, 176 44, 184 50' : 'M 150 56 L 150 60'}
        stroke="currentColor"
        strokeWidth="2"
        opacity={nasal ? 0.9 : 0.4}
      />
      <path
        d={`M 34 ${FLOOR + 6} C 70 ${FLOOR + 14}, 120 ${FLOOR + 10}, 150 ${FLOOR - 2}`}
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d={tongue}
        fill="var(--saffron-soft)"
        stroke="var(--saffron)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect
        x="30"
        y="54"
        width="9"
        height="14"
        rx="2"
        fill="var(--paper)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="30"
        y="88"
        width="9"
        height="14"
        rx="2"
        fill="var(--paper)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d={`M ${34 - shape.reach} ${shape.upper - 8} Q ${34 - shape.reach} ${shape.upper + 2} 34 ${shape.upper + 2}`}
        stroke="var(--brick)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d={`M ${34 - shape.reach} ${shape.lower + 8} Q ${34 - shape.reach} ${shape.lower - 2} 34 ${shape.lower - 2}`}
        stroke="var(--brick)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {voiced ? (
        <path
          d="M 146 74 l 4 -5 l 4 10 l 4 -10 l 4 5"
          stroke="var(--indigo)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {air ? (
        <path
          d={`M ${14 - shape.reach / 2} 62 h -8 m 3 -4 l 5 4 l -5 4`}
          stroke="var(--indigo)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="3 3"
        />
      ) : null}
    </svg>
  );
}
