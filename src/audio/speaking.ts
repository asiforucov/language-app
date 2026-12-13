let active = 0;

export function speechStarted(): void {
  active += 1;
}

export function speechEnded(): void {
  active = Math.max(0, active - 1);
}

export function isSpeaking(): boolean {
  return active > 0;
}
