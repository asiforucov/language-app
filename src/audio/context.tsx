import { createContext, useContext, type ReactNode } from 'react';
import type { AudioPlayer, PlayRequest } from './types';

const silentPlayer: AudioPlayer = {
  play: () => Promise.resolve(),
  stop: () => undefined,
};

const AudioContext = createContext<AudioPlayer>(silentPlayer);

interface AudioProviderProps {
  player: AudioPlayer;
  children: ReactNode;
}

export function AudioProvider({ player, children }: AudioProviderProps) {
  return <AudioContext.Provider value={player}>{children}</AudioContext.Provider>;
}

export function useAudio(): AudioPlayer {
  return useContext(AudioContext);
}

export function createRecordingPlayer(): AudioPlayer & { calls: PlayRequest[] } {
  const calls: PlayRequest[] = [];
  return {
    calls,
    play: (request) => {
      calls.push(request);
      return Promise.resolve();
    },
    stop: () => undefined,
  };
}
