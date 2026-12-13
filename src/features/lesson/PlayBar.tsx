import { Flag, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { clipKey } from '@/audio/clip-key';
import { useClipFlag } from '@/audio/flag-context';
import { AudioButton } from '@/components/AudioControls';
import { IconButton } from '@/components/ui/IconButton';
import { showToast } from '@/components/ui/Toast';
import { Chip } from '@/components/ui/Chip';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { usePlayback, usePrimaryAudio } from './playback';

interface PlayBarProps {
  text: string;
  primary?: boolean;
  large?: boolean;
  hideText?: boolean;
  className?: string;
}

function LargePlay({ text }: { text: string }) {
  const t = useT();
  const { play } = usePlayback();
  const [playing, setPlaying] = useState(false);
  return (
    <button
      type="button"
      aria-label={t('action.listen')}
      aria-busy={playing || undefined}
      onClick={() => {
        setPlaying(true);
        const done = () => {
          setPlaying(false);
        };
        play(text).then(done, done);
      }}
      className={cn(
        'grid size-20 place-items-center rounded-full border-2 transition-colors fast',
        playing
          ? 'border-indigo bg-indigo text-on-indigo'
          : 'border-indigo bg-indigo-soft text-indigo hover:bg-indigo hover:text-on-indigo',
      )}
    >
      <Volume2 size={36} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

export function PlayBar({
  text,
  primary = true,
  large = false,
  hideText = false,
  className,
}: PlayBarProps) {
  const t = useT();
  const { accent, speed, cycleSpeed } = usePlayback();
  const flag = useClipFlag();
  usePrimaryAudio(primary ? text : null);
  return (
    <div className={cn('flex flex-col items-center gap-3', className)}>
      {large ? <LargePlay text={text} /> : null}
      <div
        role="group"
        aria-label={t('action.listen')}
        className="flex flex-wrap items-center justify-center gap-2"
      >
        <AudioButton
          text={text}
          accent="us"
          speed={speed}
          emphasised={accent === 'us'}
          hideText={hideText}
        />
        <AudioButton
          text={text}
          accent="uk"
          speed={speed}
          emphasised={accent === 'uk'}
          hideText={hideText}
        />
        <Chip
          selected={speed !== 1}
          onClick={cycleSpeed}
          aria-label={t('audio.speed', { speed })}
          className="min-h-11 min-w-11 justify-center"
        >
          {`${speed}×`}
        </Chip>
        {flag ? (
          <IconButton
            label={t('audio.flag')}
            icon={Flag}
            size="sm"
            onClick={() => {
              flag(clipKey(text, accent)).then(
                () => {
                  showToast({ message: t('audio.flagged') });
                },
                () => undefined,
              );
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
