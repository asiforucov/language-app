import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyPrefs,
  bindUiStore,
  DEFAULT_PREFS,
  parsePrefs,
  resolveTheme,
  STORAGE_KEY,
  useUiStore,
} from './ui-store';

afterEach(() => {
  window.localStorage.clear();
  useUiStore.setState({ ...DEFAULT_PREFS });
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-size');
  document.documentElement.removeAttribute('data-calm');
});

describe('parsePrefs', () => {
  it('falls back to defaults for missing, broken or foreign data', () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('not json')).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('42')).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('null')).toEqual(DEFAULT_PREFS);
  });

  it('keeps valid fields and repairs invalid ones one by one', () => {
    const parsed = parsePrefs(
      JSON.stringify({ theme: 'dark', size: 'huge', calm: true, accent: 'uk' }),
    );
    expect(parsed.theme).toBe('dark');
    expect(parsed.size).toBe('m');
    expect(parsed.calm).toBe(true);
    expect(parsed.accent).toBe('uk');
    expect(parsed.uiLang).toBe('auto');
  });
});

describe('theme and document attributes', () => {
  it('resolves the system theme from the media query', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('writes theme, size and calm to the root element', () => {
    const root = document.documentElement;
    applyPrefs(root, { ...DEFAULT_PREFS, theme: 'dark', size: 'xl', calm: true }, false);
    expect(root.dataset['theme']).toBe('dark');
    expect(root.dataset['size']).toBe('xl');
    expect(root.dataset['calm']).toBe('true');
    applyPrefs(root, { ...DEFAULT_PREFS, calm: false }, true);
    expect(root.dataset['theme']).toBe('dark');
    expect(root.dataset['calm']).toBeUndefined();
  });
});

describe('bindUiStore', () => {
  it('applies and persists preferences and follows the system theme', () => {
    const listeners: (() => void)[] = [];
    const media = {
      matches: false,
      addEventListener: (_: string, listener: () => void) => listeners.push(listener),
      removeEventListener: vi.fn(),
    };
    vi.spyOn(window, 'matchMedia').mockReturnValue(media as unknown as MediaQueryList);
    const unbind = bindUiStore();
    expect(document.documentElement.dataset['theme']).toBe('light');

    useUiStore.getState().update({ size: 'l' });
    expect(document.documentElement.dataset['size']).toBe('l');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({
      size: 'l',
    });

    media.matches = true;
    listeners.forEach((listener) => {
      listener();
    });
    expect(document.documentElement.dataset['theme']).toBe('dark');

    unbind();
    expect(media.removeEventListener).toHaveBeenCalled();
  });

  it('survives unavailable storage', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const unbind = bindUiStore();
    expect(() => {
      useUiStore.getState().update({ calm: true });
    }).not.toThrow();
    unbind();
  });
});
