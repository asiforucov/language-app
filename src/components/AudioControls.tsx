import { Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAudio } from '@/audio/context';
import type { Accent } from '@/audio/types';
import { useUiStore } from '@/app/ui-store';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { Chip } from './ui/Chip';

interface AudioButtonProps {
  text: string;
  accent: Accent;
  speed?: number;
  emphasised?: boolean;
  hideText?: boolean;
  className?: string;
}

export function AudioButton({
  text,
  accent,
  speed = 1,
  emphasised,
  hideText = false,
  className,
}: AudioButtonProps) {
  const t = useT();
  const audio = useAudio();
  const [playing, setPlaying] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handleClick = () => {
    setPlaying(true);
    const finish = () => {
      if (mounted.current) setPlaying(false);
    };
    audio.play({ text, accent, speed }).then(finish, finish);
  };

  const accentLabel = t(accent === 'us' ? 'audio.us' : 'audio.uk');
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-busy={playing || undefined}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-small font-medium transition-colors fast',
        playing
          ? 'border-indigo bg-indigo text-on-indigo'
          : emphasised
            ? 'border-indigo bg-indigo-soft text-ink hover:bg-indigo-soft'
            : 'border-line-strong bg-paper text-ink hover:bg-mist',
        className,
      )}
    >
      <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{accent === 'us' ? 'US' : 'UK'}</span>
      <span className="sr-only">
        {hideText ? `, ${accentLabel}` : `, ${accentLabel}. ${t('audio.playItem', { text })}`}
      </span>
    </button>
  );
}

interface AudioControlsProps {
  text: string;
  className?: string;
}

export function AudioControls({ text, className }: AudioControlsProps) {
  const t = useT();
  const preferred = useUiStore((state) => state.accent);
  const [slow, setSlow] = useState(false);
  const speed = slow ? 0.8 : 1;
  return (
    <div
      role="group"
      aria-label={t('action.listen')}
      className={cn('flex flex-wrap items-center gap-2', className)}
    >
      <AudioButton text={text} accent="us" speed={speed} emphasised={preferred === 'us'} />
      <AudioButton text={text} accent="uk" speed={speed} emphasised={preferred === 'uk'} />
      <Chip
        selected={slow}
        onClick={() => {
          setSlow((value) => !value);
        }}
      >
        {t('audio.slow')}
      </Chip>
    </div>
  );
}
