import { Fragment } from 'react';

function escape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface HighlightedProps {
  text: string;
  marks: readonly string[];
  className?: string;
}

export function Highlighted({ text, marks, className }: HighlightedProps) {
  const wanted = marks.filter((mark) => mark.length > 0);
  if (wanted.length === 0) return <span className={className}>{text}</span>;
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${wanted.map(escape).join('|')})(?![\\p{L}\\p{N}])`,
    'giu',
  );
  const parts = text.split(pattern);
  const lower = new Set(wanted.map((mark) => mark.toLowerCase()));
  return (
    <span className={className}>
      {parts.map((part, index) =>
        lower.has(part.toLowerCase()) ? (
          <mark key={index} className="rounded-xs bg-saffron-soft px-0.5 font-semibold text-ink">
            {part}
          </mark>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </span>
  );
}
