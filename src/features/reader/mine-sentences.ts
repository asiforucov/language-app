export interface SentencePair {
  en: string;
  az: string;
}

export const MAX_MINED_WORDS = 25;
const ABBREVIATIONS: ReadonlySet<string> = new Set(['mr', 'mrs', 'ms', 'dr', 'st', 'prof']);

export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let current = '';
  for (const word of text.trim().split(/\s+/)) {
    if (word === '') continue;
    current = current === '' ? word : `${current} ${word}`;
    const core = word.replace(/["'»”)]+$/, '');
    const ends = /[.!?]$/.test(core);
    if (ends && !ABBREVIATIONS.has(core.slice(0, -1).toLowerCase())) {
      sentences.push(current);
      current = '';
    }
  }
  if (current !== '') sentences.push(current);
  return sentences;
}

function words(sentence: string): number {
  return sentence.split(/\s+/).filter(Boolean).length;
}

export function minedPairs(en: string, az: string): SentencePair[] {
  const left = splitSentences(en);
  const right = splitSentences(az);
  const pairs: SentencePair[] =
    left.length === right.length
      ? left.map((sentence, index) => ({ en: sentence, az: right[index] ?? '' }))
      : [{ en: en.trim(), az: az.trim() }];
  return pairs.filter(
    (pair) => words(pair.en) >= 2 && words(pair.en) <= MAX_MINED_WORDS && pair.az !== '',
  );
}
