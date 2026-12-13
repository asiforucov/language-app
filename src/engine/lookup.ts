import type { Word } from '@/data/schemas';

export interface LookupHit {
  word: Word;
  form: string;
  exact: boolean;
}

export type Lookup = (token: string) => LookupHit | null;

const IRREGULAR: Record<string, string> = {
  am: 'be',
  is: 'be',
  are: 'be',
  was: 'be',
  were: 'be',
  has: 'have',
  does: 'do',
  did: 'do',
  went: 'go',
  goes: 'go',
};

export function clean(token: string): string {
  return token
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/^[^a-z]+|[^a-z]+$/g, '');
}

function candidates(form: string): string[] {
  const out: string[] = [];
  const add = (value: string) => {
    if (value.length >= 2 && !out.includes(value)) out.push(value);
  };
  const irregular = IRREGULAR[form];
  if (irregular) add(irregular);
  if (form.endsWith('ies')) add(`${form.slice(0, -3)}y`);
  if (form.endsWith('es')) add(form.slice(0, -2));
  if (form.endsWith('s')) add(form.slice(0, -1));
  if (form.endsWith('ied')) add(`${form.slice(0, -3)}y`);
  if (form.endsWith('ed')) {
    add(form.slice(0, -2));
    add(form.slice(0, -1));
    const stem = form.slice(0, -2);
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1));
  }
  if (form.endsWith('ing')) {
    const stem = form.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1));
  }
  if (form.endsWith('er')) add(form.slice(0, -2));
  if (form.endsWith('est')) add(form.slice(0, -3));
  if (form.endsWith("'s")) add(form.slice(0, -2));
  return out;
}

export function buildLookup(words: readonly Word[]): Lookup {
  const exact = new Map<string, Word>();
  const put = (form: string | undefined, word: Word) => {
    if (!form) return;
    for (const piece of form.split(/\s+/)) {
      const key = clean(piece);
      if (key !== '' && !exact.has(key)) exact.set(key, word);
    }
  };
  for (const word of words) put(word.lemma.includes(' ') ? undefined : word.lemma, word);
  for (const word of words) {
    const forms = word.forms;
    if (!forms || word.lemma.includes(' ')) continue;
    for (const value of Object.values(forms)) {
      if (!value.includes(' ')) put(value, word);
    }
  }
  return (token) => {
    const form = clean(token);
    if (form === '') return null;
    const direct = exact.get(form);
    if (direct) return { word: direct, form, exact: true };
    for (const candidate of candidates(form)) {
      const word = exact.get(candidate);
      if (word) return { word, form, exact: false };
    }
    return null;
  };
}

export function splitTokens(text: string): { text: string; word: boolean }[] {
  return text
    .split(/([A-Za-z]+(?:['’][A-Za-z]+)*)/)
    .filter((piece) => piece !== '')
    .map((piece) => ({ text: piece, word: /^[A-Za-z]/.test(piece) }));
}
