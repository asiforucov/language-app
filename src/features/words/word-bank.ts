import type { Card, Chunk, CustomItem, Word } from '@/data/schemas';
import type { CefrLevel } from '@/engine/taxonomy';
import { foldAz, matchesQuery } from '@/lib/text';

export const STARRED_LIST = 'starred';
export const SOLID_STABILITY_DAYS = 21;

export type EntryKind = 'word' | 'chunk' | 'custom' | 'sentence';
export type Band = 'new' | 'learning' | 'solid';
export type Flag = 'starred' | 'difficult';
export type Scope = 'mine' | 'all';

export interface WordEntry {
  itemId: string;
  kind: EntryKind;
  level: CefrLevel;
  title: string;
  meaning: string;
  unitId: string | null;
  cards: readonly Card[];
  band: Band;
  difficult: boolean;
  starred: boolean;
  listIds: readonly string[];
  metAt: string;
}

export interface BankInput {
  words: readonly Word[];
  chunks: readonly Chunk[];
  customs: readonly CustomItem[];
  cards: readonly Card[];
  listItems: readonly { listId: string; itemId: string }[];
}

export interface Filters {
  query: string;
  level: CefrLevel | null;
  kind: EntryKind | null;
  band: Band | null;
  flag: Flag | null;
  listId: string | null;
}

export const NO_FILTERS: Filters = {
  query: '',
  level: null,
  kind: null,
  band: null,
  flag: null,
  listId: null,
};

export function bandOf(cards: readonly Card[]): Band {
  const reviewed = cards.filter((card) => card.fsrs.state !== 0);
  if (reviewed.length === 0) return 'new';
  const solid =
    reviewed.length === cards.length &&
    reviewed.every((card) => card.fsrs.stability >= SOLID_STABILITY_DAYS);
  return solid ? 'solid' : 'learning';
}

function group<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(key(row));
    if (list) list.push(row);
    else map.set(key(row), [row]);
  }
  return map;
}

export function buildEntries(input: BankInput): WordEntry[] {
  const cardsByItem = group(input.cards, (card) => card.itemId);
  const listsByItem = group(input.listItems, (row) => row.itemId);
  const entries: WordEntry[] = [];

  const push = (
    base: Pick<WordEntry, 'itemId' | 'kind' | 'level' | 'title' | 'meaning' | 'unitId'>,
  ) => {
    const cards = cardsByItem.get(base.itemId) ?? [];
    const memberships = (listsByItem.get(base.itemId) ?? []).map((row) => row.listId);
    entries.push({
      ...base,
      cards,
      band: bandOf(cards),
      difficult: cards.some((card) => card.leech),
      starred: memberships.includes(STARRED_LIST),
      listIds: memberships.filter((id) => id !== STARRED_LIST),
      metAt: cards.map((card) => card.createdAt).sort()[0] ?? '',
    });
  };

  for (const word of input.words) {
    for (const sense of word.senses) {
      push({
        itemId: `${word.id}#${sense.n}`,
        kind: 'word',
        level: word.cefr,
        title: word.lemma,
        meaning: sense.meaningAz.join(', '),
        unitId: word.introducedIn ?? null,
      });
    }
  }
  for (const chunk of input.chunks) {
    push({
      itemId: chunk.id,
      kind: 'chunk',
      level: chunk.cefr,
      title: chunk.text,
      meaning: chunk.meaningAz,
      unitId: chunk.introducedIn ?? null,
    });
  }
  for (const custom of input.customs) {
    const cards = cardsByItem.get(custom.id) ?? [];
    push({
      itemId: custom.id,
      kind: custom.id.startsWith('se-') ? 'sentence' : 'custom',
      level: cards[0]?.level ?? 'A1',
      title: custom.front,
      meaning: custom.back,
      unitId: null,
    });
  }
  return entries;
}

function rank(entry: WordEntry, query: string): number {
  const title = foldAz(entry.title);
  const needle = foldAz(query).trim();
  if (title === needle) return 0;
  if (title.startsWith(needle)) return 1;
  if (title.includes(needle)) return 2;
  return 3;
}

export function filterEntries(entries: readonly WordEntry[], filters: Filters): WordEntry[] {
  const matched = entries.filter(
    (entry) =>
      (filters.level === null || entry.level === filters.level) &&
      (filters.kind === null || entry.kind === filters.kind) &&
      (filters.band === null || entry.band === filters.band) &&
      (filters.flag !== 'starred' || entry.starred) &&
      (filters.flag !== 'difficult' || entry.difficult) &&
      (filters.listId === null || entry.listIds.includes(filters.listId)) &&
      matchesQuery(filters.query, entry.title, entry.meaning),
  );
  if (filters.query.trim() === '') return matched;
  return matched
    .map((entry, index) => ({ entry, index, score: rank(entry, filters.query) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((row) => row.entry);
}

export function mineOf(entries: readonly WordEntry[]): WordEntry[] {
  return entries.filter(
    (entry) => entry.cards.length > 0 || entry.starred || entry.listIds.length > 0,
  );
}

export function sortEntries(entries: readonly WordEntry[], scope: Scope): WordEntry[] {
  const copy = [...entries];
  if (scope === 'mine') {
    return copy.sort((a, b) => b.metAt.localeCompare(a.metAt) || a.title.localeCompare(b.title));
  }
  return copy.sort(
    (a, b) => a.level.localeCompare(b.level) || foldAz(a.title).localeCompare(foldAz(b.title)),
  );
}

export function hasFilters(filters: Filters): boolean {
  return (
    filters.query.trim() !== '' ||
    filters.level !== null ||
    filters.kind !== null ||
    filters.band !== null ||
    filters.flag !== null ||
    filters.listId !== null
  );
}

export function resolveItemId(raw: string, known: ReadonlySet<string>): string {
  if (known.has(raw) || raw.includes('#')) return raw;
  return known.has(`${raw}#1`) ? `${raw}#1` : raw;
}
