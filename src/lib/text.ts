const FOLD: Record<string, string> = {
  ə: 'e',
  ı: 'i',
  ö: 'o',
  ü: 'u',
  ş: 's',
  ç: 'c',
  ğ: 'g',
};

const NB_HYPHEN = String.fromCharCode(0x2011);

export function keepHyphens(value: string): string {
  return value.replace(/(^|\s)-(?=\p{L})/gu, `$1${NB_HYPHEN}`);
}

export function lowerAz(value: string): string {
  return value.toLocaleLowerCase('az');
}

export function upperAz(value: string): string {
  return value.toLocaleUpperCase('az');
}

export function foldAz(value: string): string {
  return lowerAz(value)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[əıöüşçğ]/g, (char) => FOLD[char] ?? char);
}

export function matchesQuery(query: string, ...haystack: string[]): boolean {
  const tokens = foldAz(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const folded = foldAz(haystack.join(' '));
  return tokens.every((token) => folded.includes(token));
}
