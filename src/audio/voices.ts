import type { Accent } from './types';

export type Speaker =
  | 'narrator'
  | 'kamran'
  | 'leyla'
  | 'hannah'
  | 'emma'
  | 'olivia'
  | 'priya'
  | 'marcus'
  | 'jake'
  | 'tom'
  | 'daniel';

export const VOICES: Record<Speaker, Record<Accent, string>> = {
  narrator: { us: 'af_sarah', uk: 'bm_lewis' },
  kamran: { us: 'am_adam', uk: 'bm_daniel' },
  leyla: { us: 'af_bella', uk: 'bf_isabella' },
  hannah: { us: 'af_nicole', uk: 'bf_lily' },
  emma: { us: 'af_jessica', uk: 'bf_emma' },
  olivia: { us: 'af_kore', uk: 'bf_alice' },
  priya: { us: 'af_nova', uk: 'bf_isabella' },
  marcus: { us: 'am_michael', uk: 'bm_fable' },
  jake: { us: 'am_eric', uk: 'bm_lewis' },
  tom: { us: 'am_liam', uk: 'bm_george' },
  daniel: { us: 'am_onyx', uk: 'bm_fable' },
};

export function isSpeaker(value: string): value is Speaker {
  return Object.hasOwn(VOICES, value);
}

export function voiceFor(speaker: string, accent: Accent): string {
  return VOICES[isSpeaker(speaker) ? speaker : 'narrator'][accent];
}
