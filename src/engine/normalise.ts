export interface NormaliseOptions {
  contractions?: boolean;
  spelling?: boolean;
  numbers?: boolean;
  optionalArticles?: boolean;
}

const CONTRACTIONS: Record<string, readonly string[]> = {
  "i'm": ['i', 'am'],
  "you're": ['you', 'are'],
  "he's": ['he', 'is'],
  "she's": ['she', 'is'],
  "it's": ['it', 'is'],
  "we're": ['we', 'are'],
  "they're": ['they', 'are'],
  "that's": ['that', 'is'],
  "there's": ['there', 'is'],
  "here's": ['here', 'is'],
  "what's": ['what', 'is'],
  "who's": ['who', 'is'],
  "where's": ['where', 'is'],
  "when's": ['when', 'is'],
  "how's": ['how', 'is'],
  "why's": ['why', 'is'],
  "let's": ['let', 'us'],
  "can't": ['can', 'not'],
  cannot: ['can', 'not'],
  "won't": ['will', 'not'],
  "shan't": ['shall', 'not'],
  "ain't": ['am', 'not'],
  gonna: ['going', 'to'],
  wanna: ['want', 'to'],
  gotta: ['got', 'to'],
};

const SUFFIX_CONTRACTIONS: Record<string, string> = {
  ll: 'will',
  ve: 'have',
  re: 'are',
  m: 'am',
  d: 'would',
};

const US_FORMS: Record<string, string> = {};

function addSpelling(
  uk: readonly string[],
  us: readonly string[],
  suffixes: readonly string[],
): void {
  uk.forEach((stem, index) => {
    for (const suffix of suffixes) US_FORMS[`${stem}${suffix}`] = `${us[index] ?? stem}${suffix}`;
  });
}

addSpelling(
  [
    'colour',
    'favour',
    'neighbour',
    'behaviour',
    'honour',
    'labour',
    'humour',
    'rumour',
    'flavour',
    'harbour',
    'savour',
    'vapour',
    'odour',
    'rigour',
  ],
  [
    'color',
    'favor',
    'neighbor',
    'behavior',
    'honor',
    'labor',
    'humor',
    'rumor',
    'flavor',
    'harbor',
    'savor',
    'vapor',
    'odor',
    'rigor',
  ],
  ['', 's', 'ed', 'ing', 'ful', 'ite', 'ites'],
);
addSpelling(
  [
    'centre',
    'theatre',
    'metre',
    'litre',
    'fibre',
    'calibre',
    'kilometre',
    'centimetre',
    'millimetre',
  ],
  [
    'center',
    'theater',
    'meter',
    'liter',
    'fiber',
    'caliber',
    'kilometer',
    'centimeter',
    'millimeter',
  ],
  ['', 's'],
);
addSpelling(
  [
    'organise',
    'realise',
    'recognise',
    'apologise',
    'memorise',
    'emphasise',
    'summarise',
    'specialise',
    'criticise',
    'minimise',
    'maximise',
    'customise',
    'prioritise',
    'authorise',
    'civilise',
    'finalise',
    'normalise',
    'visualise',
    'analyse',
    'paralyse',
  ],
  [
    'organize',
    'realize',
    'recognize',
    'apologize',
    'memorize',
    'emphasize',
    'summarize',
    'specialize',
    'criticize',
    'minimize',
    'maximize',
    'customize',
    'prioritize',
    'authorize',
    'civilize',
    'finalize',
    'normalize',
    'visualize',
    'analyze',
    'paralyze',
  ],
  ['', 's', 'd', 'r', 'rs'],
);
addSpelling(
  ['organisation', 'realisation', 'recognition'],
  ['organization', 'realization', 'recognition'],
  ['', 's'],
);
addSpelling(
  ['travell', 'cancell', 'labell', 'modell', 'counsell', 'signall', 'fuell', 'marvell'],
  ['travel', 'cancel', 'label', 'model', 'counsel', 'signal', 'fuel', 'marvel'],
  ['ed', 'ing', 'er', 'ers'],
);
Object.assign(US_FORMS, {
  grey: 'gray',
  greys: 'grays',
  programme: 'program',
  programmes: 'programs',
  licence: 'license',
  defence: 'defense',
  offence: 'offense',
  pretence: 'pretense',
  catalogue: 'catalog',
  catalogues: 'catalogs',
  dialogue: 'dialog',
  dialogues: 'dialogs',
  cheque: 'check',
  cheques: 'checks',
  tyre: 'tire',
  tyres: 'tires',
  mum: 'mom',
  mummy: 'mommy',
  jewellery: 'jewelry',
  cosy: 'cozy',
  enquire: 'inquire',
  enquiry: 'inquiry',
  ageing: 'aging',
  judgement: 'judgment',
  plough: 'plow',
  pyjamas: 'pajamas',
  aluminium: 'aluminum',
  speciality: 'specialty',
  maths: 'math',
  sceptical: 'skeptical',
  sceptic: 'skeptic',
  storey: 'story',
  storeys: 'stories',
  whilst: 'while',
  amongst: 'among',
  towards: 'toward',
  practise: 'practice',
  practised: 'practiced',
  practising: 'practicing',
  mould: 'mold',
  smoulder: 'smolder',
  draught: 'draft',
  cancelled: 'canceled',
  moustache: 'mustache',
  manoeuvre: 'maneuver',
  paediatric: 'pediatric',
  anaemia: 'anemia',
  foetus: 'fetus',
  oestrogen: 'estrogen',
});

const UNITS: Record<string, number> = {
  zero: 0,
  oh: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const ARTICLES = new Set(['a', 'an', 'the']);

export function unifyQuotes(input: string): string {
  return input
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―−]/g, '-');
}

type NumberKind = 'unit' | 'teen' | 'tens' | 'hundred' | 'thousand';

function numberKind(token: string): NumberKind | null {
  if (token in UNITS) return (UNITS[token] as number) >= 10 ? 'teen' : 'unit';
  if (token in TENS) return 'tens';
  if (token === 'hundred') return 'hundred';
  if (token === 'thousand') return 'thousand';
  return null;
}

function continues(last: NumberKind, next: NumberKind, token: string): boolean {
  if (next === 'hundred' || next === 'thousand') return true;
  if (last === 'unit' || last === 'teen') return false;
  if (last === 'tens') return next === 'unit' && token !== 'zero' && token !== 'oh';
  return true;
}

export function combineNumberWords(tokens: readonly string[]): string[] {
  const out: string[] = [];
  let total = 0;
  let current = 0;
  let last: NumberKind | null = null;

  const flush = () => {
    if (last !== null) out.push(String(total + current));
    total = 0;
    current = 0;
    last = null;
  };

  tokens.forEach((token, index) => {
    const kind = numberKind(token);
    const lone = token === 'oh' && numberKind(tokens[index + 1] ?? '') === null;
    if (kind === null || lone) {
      const bridge =
        token === 'and' &&
        (last === 'hundred' || last === 'thousand') &&
        numberKind(tokens[index + 1] ?? '') !== null;
      if (!bridge) {
        flush();
        out.push(token);
      }
      return;
    }
    if (last !== null && !continues(last, kind, token)) flush();
    if (kind === 'unit' || kind === 'teen') current += UNITS[token] as number;
    else if (kind === 'tens') current += TENS[token] as number;
    else if (kind === 'hundred') current = (current === 0 ? 1 : current) * 100;
    else {
      total += (current === 0 ? 1 : current) * 1000;
      current = 0;
    }
    last = kind;
  });
  flush();
  return out;
}

function expandToken(token: string): string[] {
  const direct = CONTRACTIONS[token];
  if (direct) return [...direct];
  if (token.endsWith("n't") && token.length > 3) return [token.slice(0, -3), 'not'];
  const suffix = /^([a-z]+)'(ll|ve|re|m|d)$/.exec(token);
  if (suffix?.[1] && suffix[2]) return [suffix[1], SUFFIX_CONTRACTIONS[suffix[2]] as string];
  return [token];
}

export function rawTokens(input: string): string[] {
  const cleaned = unifyQuotes(input.normalize('NFC').toLowerCase())
    .replace(/[^\p{L}\p{N}'\-\s]/gu, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^['-]+|['-]+$/g, ''))
    .filter((token) => token.length > 0);
  return cleaned;
}

export function tokens(input: string, options: NormaliseOptions = {}): string[] {
  const {
    contractions = true,
    spelling = true,
    numbers = true,
    optionalArticles = false,
  } = options;
  let list = rawTokens(input);
  if (contractions) list = list.flatMap((token) => expandToken(token));
  list = list.flatMap((token) => (token.includes('-') ? token.split('-') : [token]));
  if (spelling) list = list.map((token) => US_FORMS[token] ?? token);
  if (numbers) list = combineNumberWords(list);
  if (optionalArticles) list = list.filter((token) => !ARTICLES.has(token));
  return list;
}

export function normaliseText(input: string, options: NormaliseOptions = {}): string {
  return tokens(input, options).join(' ');
}

export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= b.length; column += 1) {
      const cost = a[row - 1] === b[column - 1] ? 0 : 1;
      current[column] = Math.min(
        (previous[column] as number) + 1,
        (current[column - 1] as number) + 1,
        (previous[column - 1] as number) + cost,
      );
    }
    previous = current;
  }
  return previous[b.length] as number;
}

export function isTypo(expected: string, actual: string): boolean {
  return expected.length >= 5 && expected !== actual && editDistance(expected, actual) <= 1;
}
