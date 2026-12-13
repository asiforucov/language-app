export interface Combo {
  key: string;
  mod: boolean;
  shift: boolean;
  alt: boolean;
}

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const ALIASES: Record<string, string> = {
  esc: 'escape',
  return: 'enter',
  space: ' ',
  spacebar: ' ',
  up: 'arrowup',
  down: 'arrowdown',
  left: 'arrowleft',
  right: 'arrowright',
  del: 'delete',
};

const DISPLAY: Record<string, string> = {
  escape: 'Esc',
  enter: 'Enter',
  ' ': 'Space',
  arrowup: 'Up',
  arrowdown: 'Down',
  arrowleft: 'Left',
  arrowright: 'Right',
  backspace: 'Backspace',
  tab: 'Tab',
  delete: 'Del',
};

export function parseCombo(spec: string): Combo {
  const parts = spec.trim().toLowerCase().split('+');
  const rawKey = spec.trim().endsWith('+') ? '+' : (parts[parts.length - 1] ?? '');
  const key = ALIASES[rawKey] ?? rawKey;
  if (key === '') throw new Error(`Invalid shortcut: "${spec}"`);
  const modifiers = new Set(parts.slice(0, -1));
  return {
    key,
    mod: modifiers.has('mod') || modifiers.has('ctrl') || modifiers.has('cmd'),
    shift: modifiers.has('shift'),
    alt: modifiers.has('alt'),
  };
}

export function parseChord(spec: string): Combo[] {
  return spec
    .trim()
    .split(/\s+/)
    .map((part) => parseCombo(part));
}

function isSymbol(key: string): boolean {
  return key.length === 1 && key !== ' ' && !/[a-z0-9]/i.test(key);
}

export function matchesCombo(event: KeyLike, combo: Combo): boolean {
  const pressed = event.key.toLowerCase();
  if (pressed !== combo.key) return false;
  const mod = event.ctrlKey || event.metaKey;
  if (mod !== combo.mod) return false;
  if (event.altKey !== combo.alt) return false;
  if (isSymbol(combo.key)) return true;
  return event.shiftKey === combo.shift;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

const INTERACTIVE_ROLES = new Set([
  'button',
  'radio',
  'checkbox',
  'switch',
  'tab',
  'menuitem',
  'option',
  'combobox',
  'link',
]);

export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (
    tag === 'BUTTON' ||
    tag === 'SUMMARY' ||
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT'
  ) {
    return true;
  }
  if (tag === 'A' && target.hasAttribute('href')) return true;
  return INTERACTIVE_ROLES.has(target.getAttribute('role') ?? '');
}

export function isMacPlatform(platform: string): boolean {
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function formatCombo(spec: string, mac: boolean): string[] {
  return parseChord(spec).flatMap((combo, index) => {
    const parts: string[] = [];
    if (index > 0) parts.push('then');
    if (combo.mod) parts.push(mac ? '⌘' : 'Ctrl');
    if (combo.alt) parts.push(mac ? '⌥' : 'Alt');
    if (combo.shift && !isSymbol(combo.key)) parts.push(mac ? '⇧' : 'Shift');
    parts.push(DISPLAY[combo.key] ?? combo.key.toUpperCase());
    return parts;
  });
}

export interface ChordMatcher {
  feed(event: KeyLike, timestamp: number): string | null;
  reset(): void;
}

export function createChordMatcher(specs: string[], timeoutMs = 1000): ChordMatcher {
  const chords = specs.map((spec) => ({ spec, combos: parseChord(spec) }));
  let pressed: KeyLike[] = [];
  let last = 0;

  const fits = (sequence: KeyLike[]) =>
    chords.filter(
      (chord) =>
        sequence.length <= chord.combos.length &&
        sequence.every((event, index) => {
          const combo = chord.combos[index];
          return combo !== undefined && matchesCombo(event, combo);
        }),
    );

  return {
    reset() {
      pressed = [];
    },
    feed(event, timestamp) {
      if (timestamp - last > timeoutMs) pressed = [];
      last = timestamp;
      let candidate = [...pressed, event];
      let matches = fits(candidate);
      if (matches.length === 0 && pressed.length > 0) {
        candidate = [event];
        matches = fits(candidate);
      }
      if (matches.length === 0) {
        pressed = [];
        return null;
      }
      const complete = matches.find((chord) => chord.combos.length === candidate.length);
      if (complete) {
        pressed = [];
        return complete.spec;
      }
      pressed = candidate;
      return null;
    },
  };
}
