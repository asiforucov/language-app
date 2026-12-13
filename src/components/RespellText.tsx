import { splitRespell } from '@/engine/respell-parts';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { Popover, PopoverContent, PopoverTrigger } from './ui/Popover';

const EXPLANATIONS: Record<string, DictKey> = {
  θ: 'pronounce.theta',
  ð: 'pronounce.eth',
  w: 'pronounce.w',
  ŋ: 'pronounce.ng',
};

function SpecialSound({ char, stressed }: { char: string; stressed: boolean }) {
  const t = useT();
  const key = EXPLANATIONS[char];
  if (!key) return <span>{char}</span>;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={char}
          className={cn(
            'rounded-xs bg-saffron-soft px-0.5 text-ink underline decoration-saffron decoration-dotted underline-offset-4',
            stressed && 'font-bold',
          )}
        >
          {char}
        </button>
      </PopoverTrigger>
      <PopoverContent showClose className="pr-10">
        <p lang="az" className="text-body text-ink">
          <span className="mr-2 font-display text-title-s font-semibold">{char}</span>
          {t(key)}
        </p>
      </PopoverContent>
    </Popover>
  );
}

interface RespellTextProps {
  value: string;
  className?: string;
}

export function RespellText({ value, className }: RespellTextProps) {
  const parts = splitRespell(value);
  return (
    <span lang="az" translate="no" className={cn('font-text text-ink', className)}>
      {parts.map((part, index) =>
        part.special ? (
          <SpecialSound key={index} char={part.text} stressed={part.stressed} />
        ) : (
          <span key={index} className={part.stressed ? 'font-bold' : undefined}>
            {part.text}
          </span>
        ),
      )}
    </span>
  );
}
