export type Sfx = 'correct' | 'notYet' | 'complete' | 'stamp';

export interface SfxNote {
  freq: number;
  start: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  slideTo?: number;
}

export const MASTER_GAIN = 0.12;

export const SFX_NOTES: Record<Sfx, readonly SfxNote[]> = {
  correct: [
    { freq: 659.25, start: 0, duration: 0.12, gain: 0.6 },
    { freq: 880, start: 0.09, duration: 0.22, gain: 0.6 },
  ],
  notYet: [
    { freq: 392, start: 0, duration: 0.18, gain: 0.45 },
    { freq: 329.63, start: 0.13, duration: 0.28, gain: 0.4 },
  ],
  complete: [
    { freq: 523.25, start: 0, duration: 0.18, gain: 0.55 },
    { freq: 659.25, start: 0.1, duration: 0.18, gain: 0.55 },
    { freq: 783.99, start: 0.2, duration: 0.18, gain: 0.55 },
    { freq: 1046.5, start: 0.3, duration: 0.5, gain: 0.6 },
  ],
  stamp: [
    { freq: 150, slideTo: 52, start: 0, duration: 0.26, gain: 1, type: 'triangle' },
    { freq: 90, slideTo: 40, start: 0, duration: 0.3, gain: 0.8, type: 'sine' },
  ],
};

export interface ParamLike {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
  exponentialRampToValueAtTime(value: number, time: number): unknown;
}

export interface NodeLike {
  connect(target: unknown): unknown;
}

export interface OscillatorLike extends NodeLike {
  type: OscillatorType;
  frequency: ParamLike;
  start(when: number): void;
  stop(when: number): void;
}

export interface GainLike extends NodeLike {
  gain: ParamLike;
}

export interface ContextLike {
  currentTime: number;
  state: string;
  destination: unknown;
  resume(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
}

export interface SfxDeps {
  createContext: () => ContextLike | null;
  enabled: () => boolean;
  busy: () => boolean;
}

const ATTACK = 0.006;
const FLOOR = 0.0001;

function schedule(context: ContextLike, note: SfxNote, origin: number): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const begin = origin + note.start;
  const end = begin + note.duration;
  oscillator.type = note.type ?? 'sine';
  oscillator.frequency.setValueAtTime(note.freq, begin);
  if (note.slideTo !== undefined) {
    oscillator.frequency.exponentialRampToValueAtTime(note.slideTo, end);
  }
  gain.gain.setValueAtTime(FLOOR, begin);
  gain.gain.linearRampToValueAtTime(note.gain * MASTER_GAIN, begin + ATTACK);
  gain.gain.exponentialRampToValueAtTime(FLOOR, end);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(begin);
  oscillator.stop(end + 0.02);
}

export function createSfx(deps: SfxDeps): (sfx: Sfx) => void {
  return (sfx) => {
    if (!deps.enabled() || deps.busy()) return;
    const context = deps.createContext();
    if (!context) return;
    const play = () => {
      const origin = context.currentTime + 0.02;
      for (const note of SFX_NOTES[sfx]) schedule(context, note, origin);
    };
    if (context.state === 'suspended') {
      context.resume().then(play, () => undefined);
    } else {
      play();
    }
  };
}
