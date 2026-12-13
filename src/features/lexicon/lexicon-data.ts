import type { NarDb } from '@/data/db';
import type { CefrLevel } from '@/engine/taxonomy';
import { foldAz } from '@/lib/text';
import { createCustom, findDuplicate, mineSentence } from '@/features/words/words-data';

export const LEX_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type LexLevel = (typeof LEX_LEVELS)[number];

export interface LexEntry {
  l: string;
  p: string;
  c: LexLevel;
  a: string[];
  i?: string;
  u?: string;
  f?: Partial<Record<'plural' | 'past' | 'pp' | 'third' | 'ing' | 'comp' | 'sup', string>>;
  e?: [string, string];
  r?: number;
  d?: string;
  k?: string[];
}

export interface LexSentence {
  id: number;
  en: string;
  az: string;
  c: LexLevel;
}

const cache = new Map<string, Promise<unknown>>();

function getJson<T>(file: string): Promise<T> {
  let hit = cache.get(file) as Promise<T> | undefined;
  if (!hit) {
    hit = fetch(`${import.meta.env.BASE_URL}lexicon/${file}`).then((res) => {
      if (!res.ok) throw new Error(`lexicon ${file}: ${res.status}`);
      return res.json() as Promise<T>;
    });
    hit.catch(() => cache.delete(file));
    cache.set(file, hit);
  }
  return hit;
}

export async function loadLexicon(): Promise<LexEntry[]> {
  const parts = await Promise.all(
    LEX_LEVELS.map((level) => getJson<LexEntry[]>(`lex-${level.toLowerCase()}.json`)),
  );
  return parts.flat();
}

export async function loadSentences(): Promise<LexSentence[]> {
  const rows = await getJson<[number, string, string, LexLevel][]>('sentences.json');
  return rows.map(([id, en, az, c]) => ({ id, en, az, c }));
}

export const POS_GROUPS = ['noun', 'verb', 'adj', 'adv', 'phrase'] as const;
export type PosGroup = (typeof POS_GROUPS)[number];

export function posGroup(entry: LexEntry): PosGroup | 'other' {
  if (entry.l.includes(' ') && entry.p !== 'verb') return 'phrase';
  if (entry.p === 'phrase') return 'phrase';
  return (POS_GROUPS as readonly string[]).includes(entry.p) ? (entry.p as PosGroup) : 'other';
}

export const LEX_TOPICS = [
  'food',
  'family',
  'body',
  'clothes',
  'animals',
  'nature',
  'travel',
  'home',
  'work',
  'it',
  'health',
  'school',
  'sports',
  'arts',
  'time',
] as const;
export type LexTopic = (typeof LEX_TOPICS)[number];

export interface LexFilter {
  query: string;
  topic?: LexTopic | 'all';
  level: LexLevel | 'all';
  pos: PosGroup | 'other' | 'all';
}

export function filterLexicon(all: readonly LexEntry[], f: LexFilter): LexEntry[] {
  const q = foldAz(f.query).trim();
  return all.filter((e) => {
    if (f.level !== 'all' && e.c !== f.level) return false;
    if (f.pos !== 'all' && posGroup(e) !== f.pos) return false;
    if (f.topic && f.topic !== 'all' && !e.k?.includes(f.topic)) return false;
    if (q === '') return true;
    return foldAz(e.l).includes(q) || e.a.some((az) => foldAz(az).includes(q)) || (e.d?.toLowerCase().includes(q) ?? false);
  });
}

export function filterSentences(all: readonly LexSentence[], query: string, level: LexLevel | 'all') {
  const q = foldAz(query).trim();
  return all.filter(
    (s) => (level === 'all' || s.c === level) && (q === '' || foldAz(s.en).includes(q) || foldAz(s.az).includes(q)),
  );
}

const asCefr = (level: LexLevel): CefrLevel => (level === 'C2' ? 'C1' : level);

export async function addLexEntry(db: NarDb, entry: LexEntry, now: Date): Promise<'added' | 'exists'> {
  const customs = await db.customItems.toArray();
  if (findDuplicate(customs, 'custom', entry.l)) return 'exists';
  await createCustom(
    db,
    { kind: 'custom', front: entry.l, back: entry.a.length > 0 ? entry.a.join(', ') : (entry.d ?? entry.l), ...(entry.e ? { example: entry.e[0] } : {}) },
    asCefr(entry.c),
    now,
  );
  return 'added';
}

export function addLexSentence(db: NarDb, s: LexSentence, now: Date) {
  return mineSentence(db, { en: s.en, az: s.az }, asCefr(s.c), now);
}
