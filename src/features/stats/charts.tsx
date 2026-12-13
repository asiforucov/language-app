import '@/i18n/dict/stats';
import { useEffect, useRef, type ReactNode } from 'react';
import type { DictKey } from '@/i18n/dictionary';
import type { HeatCell, WeekBar } from '@/engine/stats';
import { STRANDS, type Skill, type Strand } from '@/engine/taxonomy';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { formatDateAz } from '@/lib/datetime';

export const SKILL_KEYS: Record<Skill, DictKey> = {
  vocabulary: 'stats.skill.vocabulary',
  grammar: 'stats.skill.grammar',
  listening: 'stats.skill.listening',
  reading: 'stats.skill.reading',
  speaking: 'stats.skill.speaking',
  writing: 'stats.skill.writing',
  pronunciation: 'stats.skill.pronunciation',
  pragmatics: 'stats.skill.pragmatics',
};

export const STRAND_KEYS: Record<Strand, DictKey> = {
  input: 'stats.strand.input',
  output: 'stats.strand.output',
  language: 'stats.strand.language',
  fluency: 'stats.strand.fluency',
};

const STRAND_FILL: Record<Strand, string> = {
  input: 'fill-indigo',
  output: 'fill-saffron',
  language: 'fill-leaf',
  fluency: 'fill-ink-2',
};

const STRAND_BG: Record<Strand, string> = {
  input: 'bg-indigo',
  output: 'bg-saffron',
  language: 'bg-leaf',
  fluency: 'bg-ink-2',
};

const MONTHS_SHORT = [
  'yan',
  'fev',
  'mar',
  'apr',
  'may',
  'iyn',
  'iyl',
  'avq',
  'sen',
  'okt',
  'noy',
  'dek',
] as const;

export const RADAR_SKILLS = [
  'vocabulary',
  'grammar',
  'listening',
  'reading',
  'speaking',
  'writing',
] as const satisfies readonly Skill[];

export function DataTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: readonly string[];
  rows: readonly (readonly ReactNode[])[];
}) {
  return (
    <div className="scroll-visible overflow-x-auto">
      <table className="w-full min-w-64 text-left text-small">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-ink-2">
            {head.map((cell, index) => (
              <th
                key={cell}
                scope="col"
                className={cn('py-2 pr-4 font-medium', index > 0 && 'text-right')}
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-line last:border-0">
              {row.map((cell, column) => (
                <td key={column} className={cn('tabular py-2 pr-4', column > 0 && 'text-right')}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const RADAR_W = 340;
const RADAR_H = 270;
const CENTER_X = RADAR_W / 2;
const CENTER_Y = RADAR_H / 2;
const RADIUS = 80;

function radarPoint(index: number, count: number, value: number): [number, number] {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  return [CENTER_X + Math.cos(angle) * RADIUS * value, CENTER_Y + Math.sin(angle) * RADIUS * value];
}

function polygon(count: number, value: (index: number) => number): string {
  return Array.from({ length: count }, (_, index) =>
    radarPoint(index, count, value(index))
      .map((n) => n.toFixed(1))
      .join(','),
  ).join(' ');
}

export function SkillRadar({ values }: { values: Partial<Record<Skill, number>> }) {
  const t = useT();
  const count = RADAR_SKILLS.length;
  const percent = (skill: Skill) => Math.round((values[skill] ?? 0) * 100);
  const label = t('stats.skills.label', {
    list: RADAR_SKILLS.map((skill) => `${t(SKILL_KEYS[skill])} ${percent(skill)}`).join(', '),
  });
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${RADAR_W} ${RADAR_H}`}
      className="mx-auto block w-full max-w-sm"
    >
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon
          key={ring}
          points={polygon(count, () => ring)}
          className="fill-none stroke-line"
          strokeWidth={ring === 1 ? 1.5 : 1}
        />
      ))}
      {RADAR_SKILLS.map((skill, index) => {
        const [x, y] = radarPoint(index, count, 1);
        return (
          <line
            key={skill}
            x1={CENTER_X}
            y1={CENTER_Y}
            x2={x}
            y2={y}
            className="stroke-line"
            strokeWidth={1}
          />
        );
      })}
      <polygon
        points={polygon(count, (index) => values[RADAR_SKILLS[index] as Skill] ?? 0)}
        className="fill-indigo/20 stroke-indigo"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {RADAR_SKILLS.map((skill, index) => {
        const [px, py] = radarPoint(index, count, values[skill] ?? 0);
        const [lx, ly] = radarPoint(index, count, 1.3);
        const anchor = lx < CENTER_X - 6 ? 'end' : lx > CENTER_X + 6 ? 'start' : 'middle';
        return (
          <g key={skill}>
            <circle cx={px} cy={py} r={3.5} className="fill-indigo" />
            <text
              x={lx}
              y={ly}
              textAnchor={anchor}
              className="fill-ink text-[12px] font-medium"
              dominantBaseline="middle"
            >
              <tspan x={lx} dy="-0.6em">
                {t(SKILL_KEYS[skill])}
              </tspan>
              <tspan x={lx} dy="1.3em" className="fill-ink-2 tabular">
                {percent(skill)}
              </tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const CELL = 11;
const GAP = 3;
const HEAT_FILL = [
  'fill-mist',
  'fill-indigo/25',
  'fill-indigo/50',
  'fill-indigo/75',
  'fill-indigo',
] as const;

export function Heatmap({
  weeks,
  label,
}: {
  weeks: readonly (readonly HeatCell[])[];
  label: string;
}) {
  const t = useT();
  const scroller = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = scroller.current;
    const outer = frame.current;
    if (!node || !outer) return undefined;
    node.scrollLeft = node.scrollWidth;
    const update = () => {
      outer.dataset['earlier'] = node.scrollLeft > 4 ? 'yes' : 'no';
    };
    update();
    node.addEventListener('scroll', update, { passive: true });
    return () => {
      node.removeEventListener('scroll', update);
    };
  }, []);
  const width = weeks.length * (CELL + GAP) - GAP;
  const top = 16;
  const height = top + 7 * (CELL + GAP) - GAP;
  return (
    <div ref={frame} className="group flex flex-col gap-2" data-earlier="no">
      <div
        ref={scroller}
        className="scroll-visible overflow-x-auto pb-2 group-data-[earlier=yes]:[mask-image:linear-gradient(to_right,transparent,black_2rem)]"
      >
        <svg
          role="img"
          aria-label={label}
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="block max-w-none"
        >
          {weeks.map((week, column) => {
            const first = week.find((cell) => cell.date.endsWith('-01'));
            const x = column * (CELL + GAP);
            return first && x < width - 24 ? (
              <text key={`m-${column}`} x={x} y={10} className="fill-ink-2 text-[11px]">
                {MONTHS_SHORT[Number(first.date.slice(5, 7)) - 1]}
              </text>
            ) : null;
          })}
          {weeks.map((week, column) =>
            week.map((cell, row) =>
              cell.future ? null : (
                <rect
                  key={cell.date}
                  x={column * (CELL + GAP)}
                  y={top + row * (CELL + GAP)}
                  width={CELL}
                  height={CELL}
                  rx={2}
                  className={HEAT_FILL[cell.level]}
                >
                  <title>
                    {t('stats.activity.cell', {
                      date: formatDateAz(cell.date),
                      minutes: Math.round(cell.minutes),
                    })}
                  </title>
                </rect>
              ),
            ),
          )}
        </svg>
      </div>
      <p className="hidden text-caption text-ink-2 group-data-[earlier=yes]:block">
        {t('stats.activity.earlier')}
      </p>
      <div className="flex items-center gap-1.5 text-caption text-ink-2" aria-hidden="true">
        <span>{t('stats.activity.less')}</span>
        {HEAT_FILL.map((fill, index) => (
          <svg key={index} width={CELL} height={CELL}>
            <rect width={CELL} height={CELL} rx={2} className={fill} />
          </svg>
        ))}
        <span>{t('stats.activity.more')}</span>
      </div>
    </div>
  );
}

function niceMax(value: number): number {
  const steps = [30, 60, 120, 180, 240, 300, 420, 600, 900, 1200];
  return steps.find((step) => step >= value) ?? Math.ceil(value / 600) * 600;
}

const BAR_W = 280;
const BAR_H = 150;

export function StrandBars({ bars, label }: { bars: readonly WeekBar[]; label: string }) {
  const t = useT();
  const max = niceMax(Math.max(0, ...bars.map((bar) => bar.total)));
  const slot = BAR_W / bars.length;
  const bar = slot * 0.56;
  return (
    <div className="flex flex-col gap-3">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${BAR_W + 34} ${BAR_H + 26}`}
        className="block w-full max-w-xl"
      >
        {[0, 0.5, 1].map((fraction) => {
          const y = 6 + (BAR_H - 6) * (1 - fraction);
          return (
            <g key={fraction}>
              <line x1={30} x2={BAR_W + 34} y1={y} y2={y} className="stroke-line" strokeWidth={1} />
              <text x={26} y={y + 3} textAnchor="end" className="fill-ink-2 tabular text-[11px]">
                {Math.round(max * fraction)}
              </text>
            </g>
          );
        })}
        {bars.map((week, index) => {
          let floor = BAR_H;
          const x = 34 + index * slot + (slot - bar) / 2;
          return (
            <g key={week.from}>
              {STRANDS.map((strand) => {
                const value = week.strands[strand];
                const height = ((BAR_H - 6) * value) / max;
                floor -= height;
                return height > 0 ? (
                  <rect
                    key={strand}
                    x={x}
                    y={floor}
                    width={bar}
                    height={height}
                    className={STRAND_FILL[strand]}
                  />
                ) : null;
              })}
              <text
                x={x + bar / 2}
                y={BAR_H + 14}
                textAnchor="middle"
                className="fill-ink-2 tabular text-[10px]"
              >
                {`${Number(week.from.slice(8))}.${week.from.slice(5, 7)}`}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-small text-ink-2">
        {STRANDS.map((strand) => (
          <li key={strand} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn('size-3 rounded-xs', STRAND_BG[strand])} />
            {t(STRAND_KEYS[strand])}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DueBars({
  days,
  label,
}: {
  days: readonly { date: string; due: number }[];
  label: string;
}) {
  const max = Math.max(5, ...days.map((day) => day.due));
  const slot = BAR_W / days.length;
  const bar = slot * 0.6;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${BAR_W + 8} ${BAR_H + 24}`}
      className="block w-full max-w-xl"
    >
      <line x1={0} x2={BAR_W + 8} y1={BAR_H + 4} y2={BAR_H + 4} className="stroke-line" />
      {days.map((day, index) => {
        const height = ((BAR_H - 20) * day.due) / max;
        const x = 4 + index * slot + (slot - bar) / 2;
        return (
          <g key={day.date}>
            {day.due > 0 ? (
              <>
                <rect
                  x={x}
                  y={BAR_H + 4 - height}
                  width={bar}
                  height={height}
                  rx={2}
                  className={index === 0 ? 'fill-indigo' : 'fill-indigo/55'}
                />
                <text
                  x={x + bar / 2}
                  y={BAR_H - height - 1}
                  textAnchor="middle"
                  className="fill-ink tabular text-[11px] font-medium"
                >
                  {day.due}
                </text>
              </>
            ) : null}
            <text
              x={x + bar / 2}
              y={BAR_H + 18}
              textAnchor="middle"
              className="fill-ink-2 tabular text-[10px]"
            >
              {Number(day.date.slice(8))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
