import type { AudioPlayer, PlayRequest } from './types';

const LANGUAGE = { us: 'en-US', uk: 'en-GB' } as const;

function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  lang: string,
): SpeechSynthesisVoice | undefined {
  const exact = voices.filter((voice) => voice.lang.replace('_', '-') === lang);
  const loose = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()),
  );
  const pool = exact.length > 0 ? exact : loose;
  return pool.find((voice) => voice.localService) ?? pool[0];
}

export function createWebSpeechPlayer(): AudioPlayer {
  const available = typeof window !== 'undefined' && 'speechSynthesis' in window;
  return {
    play(request: PlayRequest) {
      if (!available) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(request.text);
        const lang = LANGUAGE[request.accent];
        utterance.lang = lang;
        utterance.rate = request.speed;
        const voice = pickVoice(synth.getVoices(), lang);
        if (voice) utterance.voice = voice;
        const limit = window.setTimeout(
          resolve,
          1500 + (request.text.length * 120) / request.speed,
        );
        const finish = () => {
          window.clearTimeout(limit);
          resolve();
        };
        utterance.onend = finish;
        utterance.onerror = finish;
        synth.speak(utterance);
      });
    },
    stop() {
      if (available) window.speechSynthesis.cancel();
    },
  };
}
