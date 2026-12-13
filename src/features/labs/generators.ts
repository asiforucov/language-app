import type { Exercise, MinimalPairSet } from '@/data/schemas';
import { createRng, type Rng } from '@/engine/rng';
import type { CefrLevel, ExerciseType } from '@/engine/taxonomy';
import type { LabText, LabTexts } from './lab-data';

type Difficulty = 1 | 2 | 3 | 4 | 5;

export type DictationKind = 'word' | 'sentence' | 'paragraph';
export type NumberKind = 'price' | 'phone' | 'time' | 'date' | 'year' | 'spelling' | 'email';

export const NUMBER_KINDS: readonly NumberKind[] = [
  'price',
  'phone',
  'time',
  'date',
  'year',
  'spelling',
  'email',
];

const MAX_PARAGRAPH_WORDS = 40;

function listening(id: string, level: CefrLevel, explainAz: string, difficulty: Difficulty = 2) {
  return {
    id,
    cefr: level,
    skill: 'listening' as const,
    strand: 'input' as const,
    targets: [],
    difficulty,
    explainAz,
  };
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function windows(sentences: readonly LabText[], size: number): LabText[] {
  const out: LabText[] = [];
  for (let start = 0; start + size <= sentences.length; start += 1) {
    const slice = sentences.slice(start, start + size);
    const first = slice[0];
    if (!first || !slice.every((sentence) => sentence.group === first.group)) continue;
    const en = slice.map((sentence) => sentence.en).join(' ');
    if (wordCount(en) > MAX_PARAGRAPH_WORDS) continue;
    out.push({
      ...first,
      id: `${first.id}+${size}`,
      en,
      az: slice.map((sentence) => sentence.az).join(' '),
    });
  }
  return out;
}

export function paragraphsOf(sentences: readonly LabText[]): LabText[] {
  const long = windows(sentences, 3);
  return long.length > 0 ? long : windows(sentences, 2);
}

export function dictationSet(
  texts: LabTexts,
  kind: DictationKind,
  count: number,
  seed: string,
): Exercise[] {
  const rng = createRng(seed);
  const items =
    kind === 'word'
      ? texts.words.map((word) => ({
          text: word.lemma,
          az: `${word.lemma}: ${word.az}`,
          level: word.level,
        }))
      : (kind === 'sentence' ? texts.sentences : paragraphsOf(texts.sentences)).map((entry) => ({
          text: entry.en,
          az: entry.az,
          level: entry.level,
        }));
  const difficulty: Difficulty = kind === 'word' ? 1 : kind === 'sentence' ? 2 : 3;
  return rng.sample(items, count).map((item, index) => ({
    ...listening(`lab-dictation-${kind}-${seed}-${index + 1}`, item.level, item.az, difficulty),
    type: 'dictation' as const,
    text: item.text,
  }));
}

const ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
] as const;
const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
] as const;
const ORDINAL_ONES = [
  '',
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
  'eleventh',
  'twelfth',
  'thirteenth',
  'fourteenth',
  'fifteenth',
  'sixteenth',
  'seventeenth',
  'eighteenth',
  'nineteenth',
] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const NAMES = [
  'Kamran',
  'Leyla',
  'Hannah',
  'Emma',
  'Marcus',
  'Olivia',
  'Priya',
  'Daniel',
  'Aysel',
  'Rauf',
];
const DOMAINS = ['orbit', 'tempo', 'studio', 'mail', 'baku'];
const SUFFIXES = ['com', 'net', 'org'];

export function speakBelowHundred(value: number): string {
  if (value < 20) return ONES[value] ?? '';
  const tens = TENS[Math.floor(value / 10)] ?? '';
  const ones = value % 10;
  return ones === 0 ? tens : `${tens}-${ONES[ones] ?? ''}`;
}

export function speakNumber(value: number): string {
  if (value < 100) return speakBelowHundred(value);
  if (value < 1000) {
    const rest = value % 100;
    return `${ONES[Math.floor(value / 100)] ?? ''} hundred${rest === 0 ? '' : ` ${speakBelowHundred(rest)}`}`;
  }
  const rest = value % 1000;
  return `${speakNumber(Math.floor(value / 1000))} thousand${rest === 0 ? '' : ` ${speakNumber(rest)}`}`;
}

function pairWithOh(value: number): string {
  return value < 10 ? `oh ${ONES[value] ?? ''}` : speakBelowHundred(value);
}

export function speakYear(year: number): string {
  if (year >= 2000 && year < 2010) {
    return `two thousand${year === 2000 ? '' : ` ${ONES[year - 2000] ?? ''}`}`;
  }
  if (year >= 2010) return `twenty ${pairWithOh(year % 100)}`;
  const head = speakBelowHundred(Math.floor(year / 100));
  return year % 100 === 0 ? `${head} hundred` : `${head} ${pairWithOh(year % 100)}`;
}

export function speakOrdinal(value: number): string {
  if (value < 20) return ORDINAL_ONES[value] ?? '';
  if (value % 10 === 0) return `${(TENS[Math.floor(value / 10)] ?? '').replace(/y$/, 'ie')}th`;
  return `${TENS[Math.floor(value / 10)] ?? ''}-${ORDINAL_ONES[value % 10] ?? ''}`;
}

function ordinalSuffix(value: number): string {
  if (value % 100 >= 11 && value % 100 <= 13) return 'th';
  return ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[value % 10] ?? 'th';
}

interface NumberItem {
  audio: string;
  accepted: string[];
  display: string;
  titleAz: string;
}

function digitsOf(value: string): string {
  return [...value].map((digit) => ONES[Number(digit)] ?? '').join(' ');
}

function price(rng: Rng): NumberItem {
  const dollars = rng.range(1, 99);
  const cents = rng.pick([0, 0, 25, 50, 75, 95, 99]);
  const text = cents === 0 ? `${dollars}` : `${dollars}.${cents}`;
  const audio = `${speakBelowHundred(dollars)} dollars${cents === 0 ? '' : ` ${speakBelowHundred(cents)}`}`;
  return {
    audio,
    accepted: [text, `$${text}`, cents === 0 ? `${dollars}.00` : text],
    display: `$${text}`,
    titleAz: 'Qiymət',
  };
}

function phone(rng: Rng): NumberItem {
  const head = String(rng.range(100, 999));
  const tail = String(rng.range(1000, 9999));
  return {
    audio: `${digitsOf(head)} ${digitsOf(tail)}`,
    accepted: [`${head} ${tail}`, `${head}${tail}`, `${head}-${tail}`],
    display: `${head}-${tail}`,
    titleAz: 'Telefon nömrəsi',
  };
}

function time(rng: Rng): NumberItem {
  const hour = rng.range(1, 12);
  const minute = rng.pick([0, 5, 10, 15, 20, 30, 40, 45, 50]);
  const mm = String(minute).padStart(2, '0');
  if (minute === 0) {
    return {
      audio: `${ONES[hour] ?? ''} o'clock`,
      accepted: [`${hour}:00`, `${hour}.00`, `${hour} o'clock`],
      display: `${hour}:00`,
      titleAz: 'Saat',
    };
  }
  return {
    audio: `${ONES[hour] ?? ''} ${pairWithOh(minute)}`,
    accepted: [`${hour}:${mm}`, `${hour}.${mm}`, `${hour}${mm}`],
    display: `${hour}:${mm}`,
    titleAz: 'Saat',
  };
}

function date(rng: Rng): NumberItem {
  const month = rng.range(0, 11);
  const day = rng.range(1, 28);
  const name = MONTHS[month] ?? '';
  const suffix = ordinalSuffix(day);
  return {
    audio: `${name} ${speakOrdinal(day)}`,
    accepted: [
      `${name} ${day}`,
      `${day} ${name}`,
      `${name} ${day}${suffix}`,
      `${day}${suffix} ${name}`,
    ],
    display: `${name} ${day}`,
    titleAz: 'Tarix',
  };
}

function year(rng: Rng): NumberItem {
  const value = rng.range(1901, 2029);
  return {
    audio: speakYear(value),
    accepted: [String(value)],
    display: String(value),
    titleAz: 'İl',
  };
}

function spelling(rng: Rng): NumberItem {
  const name = rng.pick(NAMES);
  return {
    audio: [...name.toUpperCase()].join(' '),
    accepted: [name],
    display: name,
    titleAz: 'Ad',
  };
}

function email(rng: Rng): NumberItem {
  const name = rng.pick(NAMES).toLowerCase();
  const domain = rng.pick(DOMAINS);
  const suffix = rng.pick(SUFFIXES);
  return {
    audio: `${name} at ${domain} dot ${suffix}`,
    accepted: [`${name}@${domain}.${suffix}`],
    display: `${name}@${domain}.${suffix}`,
    titleAz: 'E-poçt',
  };
}

const MAKERS: Record<NumberKind, (rng: Rng) => NumberItem> = {
  price,
  phone,
  time,
  date,
  year,
  spelling,
  email,
};

export function numbersSet(
  kind: NumberKind,
  count: number,
  seed: string,
  level: CefrLevel = 'A1',
): Exercise[] {
  const rng = createRng(seed);
  const seen = new Set<string>();
  const out: Exercise[] = [];
  for (let attempt = 0; attempt < count * 6 && out.length < count; attempt += 1) {
    const item = MAKERS[kind](rng);
    if (seen.has(item.display)) continue;
    seen.add(item.display);
    out.push({
      ...listening(
        `lab-numbers-${kind}-${seed}-${out.length + 1}`,
        level,
        `${item.titleAz}: ${item.display}.`,
        kind === 'email' || kind === 'phone' ? 3 : 2,
      ),
      type: 'listen-type' as const,
      audioText: item.audio,
      accepted: item.accepted,
    });
  }
  return out;
}

export function minimalPairSet(
  sets: readonly MinimalPairSet[],
  count: number,
  seed: string,
): Exercise[] {
  const rng = createRng(seed);
  const pairs = sets.flatMap((set) => set.pairs.map((pair) => ({ set, pair })));
  return rng.sample(pairs, count).map(({ set, pair }, index) => ({
    ...listening(
      `lab-pairs-${seed}-${index + 1}`,
      set.cefr,
      `${pair.a} ${pair.ipaA}, ${pair.b} ${pair.ipaB}. ${set.tipAz}`,
      2,
    ),
    type: 'minimal-pair' as const,
    pair: [pair.a, pair.b] as [string, string],
    target: rng.pick([0, 1] as const),
    errorTags: [set.tag],
  }));
}

export function poolSet(
  pool: readonly Exercise[],
  types: readonly ExerciseType[],
  count: number,
  seed: string,
): Exercise[] {
  const wanted = pool.filter((exercise) => types.includes(exercise.type));
  return createRng(seed).sample(wanted, count);
}
