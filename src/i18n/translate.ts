import { entryFor, type DictKey } from './dictionary';
import { interpolate, resolveEntry, type Params } from './resolve';
import type { LangPref, Level, Resolved } from './types';

export function resolveKey(key: DictKey, level: Level, pref: LangPref, params?: Params): Resolved {
  const resolved = resolveEntry(entryFor(key), level, pref);
  return {
    ...resolved,
    text: interpolate(resolved.text, params),
    ...(resolved.secondary
      ? { secondary: { ...resolved.secondary, text: interpolate(resolved.secondary.text, params) } }
      : {}),
    ...(resolved.onTap
      ? { onTap: { ...resolved.onTap, text: interpolate(resolved.onTap.text, params) } }
      : {}),
  };
}

export function translate(key: DictKey, level: Level, pref: LangPref, params?: Params): string {
  return resolveKey(key, level, pref, params).text;
}
