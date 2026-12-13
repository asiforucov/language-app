import '@/i18n/dict/lesson';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useUiStore } from '@/app/ui-store';
import { useAudio } from '@/audio/context';
import type { Accent } from '@/audio/types';

export const SPEEDS = [1, 0.8, 0.6, 1.2] as const;
export const SLOW_SPEED = 0.8;

export interface PlaybackApi {
  accent: Accent;
  speed: number;
  toggleAccent: () => void;
  cycleSpeed: () => void;
  play: (text: string, options?: { accent?: Accent; speed?: number }) => Promise<void>;
  playPrimary: (slow?: boolean) => void;
  setPrimary: (text: string | null) => void;
  stop: () => void;
}

const fallback: PlaybackApi = {
  accent: 'us',
  speed: 1,
  toggleAccent: () => undefined,
  cycleSpeed: () => undefined,
  play: () => Promise.resolve(),
  playPrimary: () => undefined,
  setPrimary: () => undefined,
  stop: () => undefined,
};

const PlaybackContext = createContext<PlaybackApi>(fallback);

interface PlaybackProviderProps {
  itemKey: string;
  children: ReactNode;
}

export function PlaybackProvider({ itemKey, children }: PlaybackProviderProps) {
  const audio = useAudio();
  const preferred = useUiStore((state) => state.accent);
  const [override, setOverride] = useState<{ key: string; accent: Accent } | null>(null);
  const [speed, setSpeed] = useState<number>(1);
  const primary = useRef<string | null>(null);

  const accent: Accent = override?.key === itemKey ? override.accent : preferred;

  const setPrimary = useCallback((text: string | null) => {
    primary.current = text;
  }, []);

  const play = useCallback<PlaybackApi['play']>(
    (text, options) =>
      audio.play({ text, accent: options?.accent ?? accent, speed: options?.speed ?? speed }),
    [audio, accent, speed],
  );

  const api = useMemo<PlaybackApi>(
    () => ({
      accent,
      speed,
      toggleAccent: () => {
        setOverride({ key: itemKey, accent: accent === 'us' ? 'uk' : 'us' });
      },
      cycleSpeed: () => {
        setSpeed((current) => {
          const at = SPEEDS.findIndex((candidate) => candidate === current);
          return SPEEDS[(at + 1) % SPEEDS.length] ?? 1;
        });
      },
      play,
      playPrimary: (slow = false) => {
        if (primary.current) void play(primary.current, slow ? { speed: SLOW_SPEED } : undefined);
      },
      setPrimary,
      stop: () => {
        audio.stop();
      },
    }),
    [accent, speed, itemKey, play, audio, setPrimary],
  );

  return <PlaybackContext.Provider value={api}>{children}</PlaybackContext.Provider>;
}

export function usePlayback(): PlaybackApi {
  return useContext(PlaybackContext);
}

export function usePrimaryAudio(text: string | null): void {
  const { setPrimary } = usePlayback();
  useEffect(() => {
    setPrimary(text);
    return () => {
      setPrimary(null);
    };
  }, [text, setPrimary]);
}

export function useAutoplay(text: string | null, enabled = true): void {
  const { play } = usePlayback();
  const sound = useUiStore((state) => state.sound);
  const playRef = useRef(play);
  useEffect(() => {
    playRef.current = play;
  }, [play]);
  useEffect(() => {
    if (!enabled || !sound || !text) return;
    const timer = window.setTimeout(() => {
      void playRef.current(text);
    }, 350);
    return () => {
      window.clearTimeout(timer);
    };
  }, [text, enabled, sound]);
}
