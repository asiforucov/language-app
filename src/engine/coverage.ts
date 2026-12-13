const CONTRACTIONS: Record<string, readonly string[]> = {
  "i'm": ['i', 'am'],
  "i've": ['i', 'have'],
  "i'll": ['i', 'will'],
  "i'd": ['i', 'would'],
  "let's": ['let', 'us'],
  "can't": ['can', 'not'],
  "won't": ['will', 'not'],
  "shan't": ['shall', 'not'],
  "ain't": ['am', 'not'],
};

export function tokenize(text: string): string[] {
  const normalised = text.toLowerCase().replace(/[‘’]/g, "'");
  const raw = normalised.match(/[a-z0-9]+(?:['-][a-z0-9]+)*/g) ?? [];
  return raw.flatMap((token) => expandContraction(token));
}

function expandContraction(token: string): string[] {
  const known = CONTRACTIONS[token];
  if (known) return [...known];
  if (token.endsWith("n't")) return [token.slice(0, -3), 'not'];
  const suffix = /^(.+)'(s|re|ve|ll|d|m)$/.exec(token);
  if (suffix?.[1]) {
    const parts: Record<string, string> = {
      s: 'is',
      re: 'are',
      ve: 'have',
      ll: 'will',
      d: 'would',
      m: 'am',
    };
    const extra = parts[suffix[2] ?? ''];
    return extra ? [suffix[1], extra] : [token];
  }
  return [token];
}

export function stemCandidates(token: string): string[] {
  const out: string[] = [];
  const add = (value: string) => {
    if (value.length >= 2 && value !== token) out.push(value);
  };
  if (token.endsWith('ies')) add(`${token.slice(0, -3)}y`);
  if (token.endsWith('ied')) add(`${token.slice(0, -3)}y`);
  if (token.endsWith('es')) add(token.slice(0, -2));
  if (token.endsWith('s')) add(token.slice(0, -1));
  if (token.endsWith('ed')) {
    add(token.slice(0, -2));
    add(token.slice(0, -1));
    const stem = token.slice(0, -2);
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1));
  }
  if (token.endsWith('ing')) {
    const stem = token.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1));
  }
  if (token.endsWith('est')) {
    const stem = token.slice(0, -3);
    add(stem);
    add(token.slice(0, -2));
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1));
  }
  if (token.endsWith('er')) {
    const stem = token.slice(0, -2);
    add(stem);
    add(token.slice(0, -1));
    if (stem.length > 2 && stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1));
  }
  if (token.endsWith('ly')) add(token.slice(0, -2));
  if (token.includes('-')) token.split('-').forEach(add);
  return out;
}

export type FormsIndex = ReadonlyMap<string, string>;

export interface LemmaSource {
  lemma: string;
  forms?: Partial<Record<string, string>> | undefined;
}

export function buildFormsIndex(sources: readonly LemmaSource[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const { lemma, forms } of sources) {
    const lemmaTokens = tokenize(lemma);
    const base =
      lemmaTokens.length > 1 ? (lemmaTokens[0] ?? lemma.toLowerCase()) : lemma.toLowerCase();
    for (const form of Object.values(forms ?? {})) {
      if (form) {
        for (const token of tokenize(form)) index.set(token, base);
      }
    }
  }
  return index;
}

export function isKnown(
  token: string,
  known: ReadonlySet<string>,
  forms: FormsIndex = new Map(),
): boolean {
  if (known.has(token)) return true;
  if (/^\d+(?:[.,]\d+)?$/.test(token)) return true;
  const lemma = forms.get(token);
  if (lemma !== undefined && known.has(lemma)) return true;
  return stemCandidates(token).some((candidate) => known.has(candidate));
}

export interface CoverageResult {
  total: number;
  known: number;
  ratio: number;
  unknown: string[];
}

export function computeCoverage(
  text: string,
  known: ReadonlySet<string>,
  forms: FormsIndex = new Map(),
): CoverageResult {
  const tokens = tokenize(text);
  const unknown: string[] = [];
  let knownCount = 0;
  for (const token of tokens) {
    if (isKnown(token, known, forms)) knownCount += 1;
    else unknown.push(token);
  }
  const total = tokens.length;
  return {
    total,
    known: knownCount,
    ratio: total === 0 ? 1 : knownCount / total,
    unknown: [...new Set(unknown)],
  };
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

export function wordCount(sentence: string): number {
  return (sentence.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length;
}

export function longestSentenceWords(text: string): number {
  return Math.max(0, ...splitSentences(text).map((sentence) => wordCount(sentence)));
}
