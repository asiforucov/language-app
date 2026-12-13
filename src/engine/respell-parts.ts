export interface RespellPart {
  text: string;
  stressed: boolean;
  special: boolean;
}

const VOWELS = new Set([...'aeiıoöuüə']);
const SPECIAL = new Set([...'θðwŋ']);
const GLIDES = new Set([...'yw']);
const STRESS_MARK = 'ˈ';
const ONSET_CLUSTERS = new Set([
  'pr',
  'br',
  'tr',
  'dr',
  'kr',
  'qr',
  'fr',
  'θr',
  'şr',
  'pl',
  'bl',
  'kl',
  'ql',
  'fl',
  'sl',
  'sp',
  'st',
  'sk',
  'sm',
  'sn',
  'sw',
  'tw',
  'kw',
  'qw',
  'dw',
  'θw',
  'py',
  'by',
  'ty',
  'dy',
  'ky',
  'my',
  'ny',
  'fy',
  'hy',
  'vy',
  'ly',
]);

function isVowel(char: string | undefined): boolean {
  return char !== undefined && VOWELS.has(char);
}

export function stressedSyllableEnd(value: string, start: number): number {
  let index = start;
  while (index < value.length && !isVowel(value[index])) index += 1;
  if (index >= value.length) return value.length;
  while (isVowel(value[index])) index += 1;
  while (GLIDES.has(value[index] ?? '') && !isVowel(value[index + 1])) index += 1;
  let cursor = index;
  while (cursor < value.length && !isVowel(value[cursor])) cursor += 1;
  const run = cursor - index;
  if (cursor >= value.length) return value.length;
  if (run <= 1) return index;
  const lastTwo = value.slice(cursor - 2, cursor);
  const onsetSize = ONSET_CLUSTERS.has(lastTwo) ? 2 : 1;
  return index + (run - onsetSize);
}

export function splitRespell(value: string): RespellPart[] {
  const tick = value.indexOf(STRESS_MARK);
  const clean = tick === -1 ? value : value.replace(STRESS_MARK, '');
  const stressStart = tick === -1 ? -1 : tick;
  const stressEnd = tick === -1 ? -1 : stressedSyllableEnd(clean, stressStart);
  const parts: RespellPart[] = [];
  let buffer = '';
  let bufferStressed = false;

  const flush = () => {
    if (buffer !== '') parts.push({ text: buffer, stressed: bufferStressed, special: false });
    buffer = '';
  };

  [...clean].forEach((char, index) => {
    const stressed = index >= stressStart && index < stressEnd && stressStart !== -1;
    if (SPECIAL.has(char)) {
      flush();
      parts.push({ text: char, stressed, special: true });
      return;
    }
    if (buffer !== '' && stressed !== bufferStressed) flush();
    bufferStressed = stressed;
    buffer += char;
  });
  flush();
  return parts;
}
