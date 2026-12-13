import { describe, expect, it } from 'vitest';
import {
  createChordMatcher,
  formatCombo,
  isEditableTarget,
  isInteractiveTarget,
  isMacPlatform,
  matchesCombo,
  parseChord,
  parseCombo,
  type KeyLike,
} from './keyboard';

function key(k: string, extra: Partial<KeyLike> = {}): KeyLike {
  return { key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...extra };
}

describe('parseCombo', () => {
  it('parses modifiers, aliases and symbols', () => {
    expect(parseCombo('mod+k')).toEqual({ key: 'k', mod: true, shift: false, alt: false });
    expect(parseCombo('Shift+Alt+Enter')).toEqual({
      key: 'enter',
      mod: false,
      shift: true,
      alt: true,
    });
    expect(parseCombo('esc').key).toBe('escape');
    expect(parseCombo('space').key).toBe(' ');
    expect(parseCombo('?').key).toBe('?');
    expect(parseCombo('mod++').key).toBe('+');
  });

  it('rejects an empty shortcut', () => {
    expect(() => parseCombo('')).toThrow();
  });

  it('parses chords', () => {
    expect(parseChord('g t').map((c) => c.key)).toEqual(['g', 't']);
  });
});

describe('matchesCombo', () => {
  it('accepts ctrl or meta for mod and rejects extra modifiers', () => {
    const combo = parseCombo('mod+k');
    expect(matchesCombo(key('k', { ctrlKey: true }), combo)).toBe(true);
    expect(matchesCombo(key('K', { metaKey: true }), combo)).toBe(true);
    expect(matchesCombo(key('k'), combo)).toBe(false);
    expect(matchesCombo(key('k', { ctrlKey: true, altKey: true }), combo)).toBe(false);
    expect(matchesCombo(key('j', { ctrlKey: true }), combo)).toBe(false);
  });

  it('ignores shift for symbol keys but not for letters', () => {
    expect(matchesCombo(key('?', { shiftKey: true }), parseCombo('?'))).toBe(true);
    expect(matchesCombo(key('?'), parseCombo('?'))).toBe(true);
    expect(matchesCombo(key('a', { shiftKey: true }), parseCombo('a'))).toBe(false);
    expect(matchesCombo(key('A', { shiftKey: true }), parseCombo('shift+a'))).toBe(true);
  });

  it('tells Space from Shift+Space', () => {
    expect(matchesCombo(key(' '), parseCombo('space'))).toBe(true);
    expect(matchesCombo(key(' ', { shiftKey: true }), parseCombo('space'))).toBe(false);
    expect(matchesCombo(key(' ', { shiftKey: true }), parseCombo('shift+space'))).toBe(true);
    expect(matchesCombo(key(' '), parseCombo('shift+space'))).toBe(false);
  });

  it('does not treat a plain key as a modified combo', () => {
    expect(matchesCombo(key('1', { ctrlKey: true }), parseCombo('1'))).toBe(false);
  });
});

describe('formatCombo', () => {
  it('formats for mac and other platforms', () => {
    expect(formatCombo('mod+k', true)).toEqual(['⌘', 'K']);
    expect(formatCombo('mod+k', false)).toEqual(['Ctrl', 'K']);
    expect(formatCombo('shift+enter', false)).toEqual(['Shift', 'Enter']);
    expect(formatCombo('shift+enter', true)).toEqual(['⇧', 'Enter']);
    expect(formatCombo('alt+x', false)).toEqual(['Alt', 'X']);
    expect(formatCombo('alt+x', true)).toEqual(['⌥', 'X']);
    expect(formatCombo('g t', false)).toEqual(['G', 'then', 'T']);
    expect(formatCombo('esc', false)).toEqual(['Esc']);
    expect(formatCombo('?', false)).toEqual(['?']);
  });
});

describe('platform and targets', () => {
  it('detects Apple platforms', () => {
    expect(isMacPlatform('MacIntel')).toBe(true);
    expect(isMacPlatform('iPhone')).toBe(true);
    expect(isMacPlatform('Win32')).toBe(false);
  });

  it('recognises editable targets', () => {
    expect(isEditableTarget(document.createElement('input'))).toBe(true);
    expect(isEditableTarget(document.createElement('textarea'))).toBe(true);
    expect(isEditableTarget(document.createElement('select'))).toBe(true);
    expect(isEditableTarget(document.createElement('button'))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
    const editable = document.createElement('div');
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    expect(isEditableTarget(editable)).toBe(true);
  });
});

describe('interactive targets', () => {
  it('knows which elements already react to Space and Enter', () => {
    expect(isInteractiveTarget(document.createElement('button'))).toBe(true);
    expect(isInteractiveTarget(document.createElement('select'))).toBe(true);
    const link = document.createElement('a');
    expect(isInteractiveTarget(link)).toBe(false);
    link.setAttribute('href', '/today');
    expect(isInteractiveTarget(link)).toBe(true);
    const radio = document.createElement('div');
    radio.setAttribute('role', 'radio');
    expect(isInteractiveTarget(radio)).toBe(true);
    expect(isInteractiveTarget(document.createElement('div'))).toBe(false);
    expect(isInteractiveTarget(null)).toBe(false);
  });
});

describe('chord matcher', () => {
  it('completes a two key chord within the timeout', () => {
    const matcher = createChordMatcher(['g t', 'g m']);
    expect(matcher.feed(key('g'), 0)).toBeNull();
    expect(matcher.feed(key('t'), 100)).toBe('g t');
    expect(matcher.feed(key('g'), 200)).toBeNull();
    expect(matcher.feed(key('m'), 300)).toBe('g m');
  });

  it('forgets a half chord after the timeout', () => {
    const matcher = createChordMatcher(['g t'], 500);
    matcher.feed(key('g'), 0);
    expect(matcher.feed(key('t'), 900)).toBeNull();
  });

  it('restarts when the second key does not fit but starts another chord', () => {
    const matcher = createChordMatcher(['g t']);
    matcher.feed(key('g'), 0);
    expect(matcher.feed(key('g'), 100)).toBeNull();
    expect(matcher.feed(key('t'), 200)).toBe('g t');
  });

  it('ignores unrelated keys and can be reset', () => {
    const matcher = createChordMatcher(['g t', 'k']);
    expect(matcher.feed(key('x'), 0)).toBeNull();
    matcher.feed(key('g'), 10);
    matcher.reset();
    expect(matcher.feed(key('t'), 20)).toBeNull();
    expect(matcher.feed(key('k'), 30)).toBe('k');
  });
});
