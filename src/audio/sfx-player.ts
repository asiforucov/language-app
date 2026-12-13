import { useUiStore } from '@/app/ui-store';
import { createSfx, type ContextLike } from './sfx';
import { isSpeaking } from './speaking';

let context: AudioContext | null = null;

function shared(): ContextLike | null {
  if (typeof AudioContext === 'undefined') return null;
  context ??= new AudioContext();
  return context;
}

export const playSfx = createSfx({
  createContext: shared,
  enabled: () => {
    const { sound, calm } = useUiStore.getState();
    return sound && !calm;
  },
  busy: isSpeaking,
});
