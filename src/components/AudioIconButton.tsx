import { Volume2, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useUiStore } from '@/app/ui-store';
import { useAudio } from '@/audio/context';
import { IconButton } from './ui/IconButton';

interface AudioIconButtonProps {
  text: string;
  label: string;
  icon?: LucideIcon;
  className?: string;
}

export function AudioIconButton({ text, label, icon = Volume2, className }: AudioIconButtonProps) {
  const audio = useAudio();
  const accent = useUiStore((state) => state.accent);
  const [playing, setPlaying] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const play = () => {
    setPlaying(true);
    const finish = () => {
      if (mounted.current) setPlaying(false);
    };
    audio.play({ text, accent, speed: 1 }).then(finish, finish);
  };

  return (
    <IconButton
      label={label}
      icon={icon}
      size="sm"
      variant={playing ? 'primary' : 'ghost'}
      aria-busy={playing || undefined}
      onClick={play}
      {...(className ? { className } : {})}
    />
  );
}
