export interface RespellResult {
  text: string;
  unknown: string[];
}

const MULTI: readonly (readonly [string, string])[] = [
  ['tʃ', 'ç'],
  ['dʒ', 'c'],
  ['iː', 'ii'],
  ['uː', 'uu'],
  ['ɑː', 'aa'],
  ['ɔː', 'oo'],
  ['ɜː', 'ö'],
  ['eɪ', 'ey'],
  ['aɪ', 'ay'],
  ['ɔɪ', 'oy'],
  ['aʊ', 'au'],
  ['əʊ', 'ou'],
  ['oʊ', 'ou'],
  ['ɪə', 'iə'],
  ['eə', 'eə'],
  ['ɛə', 'eə'],
  ['ʊə', 'uı'],
];

const SINGLE: Readonly<Record<string, string>> = {
  ɪ: 'i',
  e: 'e',
  ɛ: 'e',
  æ: 'ə',
  ʌ: 'a',
  ɒ: 'o',
  ʊ: 'u',
  ə: 'ı',
  ɚ: 'ır',
  ɝ: 'ör',
  ɑ: 'a',
  ɔ: 'o',
  i: 'i',
  u: 'u',
  o: 'o',
  a: 'a',
  θ: 'θ',
  ð: 'ð',
  w: 'w',
  ŋ: 'ŋ',
  ʃ: 'ş',
  ʒ: 'j',
  j: 'y',
  k: 'k',
  h: 'h',
  p: 'p',
  b: 'b',
  t: 't',
  d: 'd',
  f: 'f',
  v: 'v',
  s: 's',
  z: 'z',
  m: 'm',
  n: 'n',
  l: 'l',
  r: 'r',
  ɹ: 'r',
  ɫ: 'l',
  ɾ: 't',
};

const IGNORED = new Set(['/', '[', ']', '(', ')', '.', 'ˌ', 'ː', 'ʔ', '̩', '͡', '̯', '̃']);
const STRESS = 'ˈ';
const GOES_BEFORE_FRONT = new Set(['e', 'ə', 'i', 'ö', 'ü']);

export function respell(ipa: string): RespellResult {
  const units: string[] = [];
  const unknown: string[] = [];
  const chars = [...ipa.normalize('NFC').replace(/ɡ/g, 'g')];
  let index = 0;
  while (index < chars.length) {
    const char = chars[index] as string;
    const pair = char + (chars[index + 1] ?? '');
    const multi = MULTI.find(([source]) => source === pair);
    if (multi) {
      units.push(multi[1]);
      index += 2;
      continue;
    }
    index += 1;
    if (IGNORED.has(char)) continue;
    if (char === STRESS) {
      units.push(STRESS);
      continue;
    }
    if (char === ' ') {
      units.push(' ');
      continue;
    }
    if (char === 'g') {
      units.push('G');
      continue;
    }
    const mapped = SINGLE[char];
    if (mapped === undefined) {
      if (!unknown.includes(char)) unknown.push(char);
      continue;
    }
    units.push(mapped);
  }

  const resolved = units.map((unit, position) => {
    if (unit !== 'G') return unit;
    const next = units.slice(position + 1).find((candidate) => candidate !== STRESS);
    return next && next !== ' ' && GOES_BEFORE_FRONT.has(next[0] as string) ? 'g' : 'q';
  });
  return { text: resolved.join('').replace(/\s+/g, ' ').trim(), unknown };
}

export function respellPair(
  ipaUs: string,
  ipaUk: string,
): { us: string; uk?: string; unknown: string[] } {
  const us = respell(ipaUs);
  const uk = respell(ipaUk);
  return {
    us: us.text,
    ...(uk.text !== us.text ? { uk: uk.text } : {}),
    unknown: [...new Set([...us.unknown, ...uk.unknown])],
  };
}
