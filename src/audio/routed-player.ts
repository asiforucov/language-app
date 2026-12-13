import { speechEnded, speechStarted } from './speaking';
import type { AudioPlayer, PlayRequest } from './types';

export type AudioSource = 'packs' | 'hq' | 'system';

export interface RoutedPlayerOptions {
  packs: AudioPlayer;
  system: AudioPlayer;
  hq?: (AudioPlayer & { ready(): boolean }) | null;
  source: () => AudioSource;
  speed: () => number;
}

const MIN_SPEED = 0.4;
const MAX_SPEED = 2;

export function createRoutedPlayer(options: RoutedPlayerOptions): AudioPlayer {
  const pick = (): AudioPlayer => {
    const source = options.source();
    if (source === 'system') return options.system;
    if (source === 'hq' && options.hq?.ready()) return options.hq;
    return options.packs;
  };
  return {
    play(request: PlayRequest): Promise<void> {
      const speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, request.speed * options.speed()));
      const target = pick();
      speechStarted();
      return target
        .play({ ...request, speed })
        .catch((error: unknown) => {
          if (target === options.hq) return options.packs.play({ ...request, speed });
          throw error;
        })
        .finally(speechEnded);
    },
    stop(): void {
      options.packs.stop();
      options.system.stop();
      options.hq?.stop();
    },
  };
}
