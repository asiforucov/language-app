export type Lang = 'az' | 'en';
export type Tier = 'nav' | 'instruction' | 'explanation' | 'system';
export type Level = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type LangPref = 'auto' | 'az' | 'en';

export interface Entry {
  az: string;
  en: string;
  tier: Tier;
}

export interface Rendered {
  text: string;
  lang: Lang;
}

export interface Resolved extends Rendered {
  secondary?: Rendered;
  onTap?: Rendered;
}

export const LEVELS: readonly Level[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'];

export function entry(az: string, en: string, tier: Tier): Entry {
  return { az, en, tier };
}
