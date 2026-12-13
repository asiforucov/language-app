import type { Entry, Lang, LangPref, Level, Rendered, Resolved, Tier } from './types';

export type Mode = 'az' | 'az+en' | 'en' | 'en+az';

const BY_LEVEL: Record<Level, Record<Tier, Mode>> = {
  A0: { nav: 'az', instruction: 'az', explanation: 'az', system: 'az' },
  A1: { nav: 'az', instruction: 'az', explanation: 'az', system: 'az' },
  A2: { nav: 'az+en', instruction: 'az+en', explanation: 'az', system: 'az' },
  B1: { nav: 'en', instruction: 'en+az', explanation: 'az', system: 'az' },
  B2: { nav: 'en', instruction: 'en+az', explanation: 'en+az', system: 'az' },
  C1: { nav: 'en', instruction: 'en', explanation: 'en+az', system: 'en' },
};

const FORCED_ENGLISH: Record<Tier, Mode> = {
  nav: 'en',
  instruction: 'en+az',
  explanation: 'en+az',
  system: 'en+az',
};

export function modeFor(level: Level, tier: Tier, pref: LangPref): Mode {
  if (pref === 'az') return 'az';
  if (pref === 'en') return FORCED_ENGLISH[tier];
  return BY_LEVEL[level][tier];
}

function pick(entry: Entry, lang: Lang): Rendered {
  return { text: entry[lang], lang };
}

export function resolveEntry(entry: Entry, level: Level, pref: LangPref): Resolved {
  const mode = modeFor(level, entry.tier, pref);
  switch (mode) {
    case 'az':
      return pick(entry, 'az');
    case 'az+en':
      return { ...pick(entry, 'az'), secondary: pick(entry, 'en') };
    case 'en':
      return pick(entry, 'en');
    case 'en+az':
      return { ...pick(entry, 'en'), onTap: pick(entry, 'az') };
  }
}

export type Params = Record<string, string | number>;

export function interpolate(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{([a-zA-Z0-9_.]+)\}/g, (whole, name: string) => {
    const value = params[name];
    return value === undefined ? whole : String(value);
  });
}
