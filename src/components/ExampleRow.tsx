import { Check, Play, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { AudioIconButton } from './AudioIconButton';
import { IconButton } from './ui/IconButton';

interface ExampleRowProps {
  head: ReactNode;
  headAudio: { text: string; label: string };
  meaningAz: string;
  example: { en: string; az: string };
  exampleAudioLabel: string;
  carded: boolean;
  cardedLabel: string;
  addLabel: string;
  onAdd: () => void;
}

export function ExampleRow({
  head,
  headAudio,
  meaningAz,
  example,
  exampleAudioLabel,
  carded,
  cardedLabel,
  addLabel,
  onAdd,
}: ExampleRowProps) {
  return (
    <li className="grid gap-x-6 gap-y-2 px-4 py-3 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-center">
      <div className="flex min-w-0 items-center gap-1">
        <AudioIconButton text={headAudio.text} label={headAudio.label} />
        {head}
      </div>
      <div className="flex min-w-0 items-start gap-1">
        <AudioIconButton text={example.en} label={exampleAudioLabel} icon={Play} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1.5">
          <p lang="az" className="text-body font-medium text-ink">
            {meaningAz}
          </p>
          <p lang="en" className="text-small text-ink [overflow-wrap:anywhere]">
            {example.en}
          </p>
          <p lang="az" className="text-small text-ink-2">
            {example.az}
          </p>
        </div>
        {carded ? (
          <span
            role="img"
            aria-label={cardedLabel}
            className="inline-flex size-9 shrink-0 items-center justify-center text-leaf pointer-coarse:size-11"
          >
            <Check size={18} aria-hidden="true" />
          </span>
        ) : (
          <IconButton label={addLabel} icon={Plus} size="sm" className="shrink-0" onClick={onAdd} />
        )}
      </div>
    </li>
  );
}
