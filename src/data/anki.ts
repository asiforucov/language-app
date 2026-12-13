import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Card, Chunk, CustomItem, Word } from '@/data/schemas';
import { CEFR_LEVELS } from '@/engine/taxonomy';

export interface AnkiRow {
  front: string;
  back: string;
  audio: string;
  tags: string;
}

export type AnkiLoader = Pick<ContentLoader, 'words' | 'chunks'>;

const HEADER = [
  '#separator:comma',
  '#html:false',
  '#columns:Front,Back,Audio,Tags',
  '#tags column:4',
];

export function ankiFileName(now: Date): string {
  return `narenglish-anki-${now.toISOString().slice(0, 10)}.csv`;
}

function tagsOf(card: Card): string {
  return `NarEnglish ${card.level} ${card.itemKind}`;
}

function wordRow(card: Card, words: ReadonlyMap<string, Word>): AnkiRow | null {
  const [id, number] = card.itemId.split('#');
  const word = words.get(id ?? '');
  const sense = word?.senses.find((candidate) => candidate.n === Number(number));
  if (!word || !sense) return null;
  const example = sense.examples[0];
  return {
    front: word.lemma,
    back: [sense.meaningAz.join('; '), example ? `${example.en} (${example.az})` : '']
      .filter(Boolean)
      .join('\n'),
    audio: '',
    tags: tagsOf(card),
  };
}

function chunkRow(card: Card, chunks: ReadonlyMap<string, Chunk>): AnkiRow | null {
  const chunk = chunks.get(card.itemId);
  if (!chunk) return null;
  const example = chunk.examples[0];
  return {
    front: chunk.text,
    back: [chunk.meaningAz, example ? `${example.en} (${example.az})` : '']
      .filter(Boolean)
      .join('\n'),
    audio: '',
    tags: tagsOf(card),
  };
}

function customRow(card: Card, customs: ReadonlyMap<string, CustomItem>): AnkiRow | null {
  const item = customs.get(card.itemId);
  if (!item) return null;
  return {
    front: item.front,
    back: [item.back, item.example ?? ''].filter(Boolean).join('\n'),
    audio: '',
    tags: tagsOf(card),
  };
}

export async function buildAnkiRows(db: NarDb, loader: AnkiLoader): Promise<AnkiRow[]> {
  const [cards, customItems, wordLists, chunkLists] = await Promise.all([
    db.cards.toArray(),
    db.customItems.toArray(),
    Promise.all(CEFR_LEVELS.map((level) => loader.words(level))),
    Promise.all(CEFR_LEVELS.map((level) => loader.chunks(level))),
  ]);
  const words = new Map(wordLists.flat().map((word) => [word.id, word]));
  const chunks = new Map(chunkLists.flat().map((chunk) => [chunk.id, chunk]));
  const customs = new Map(customItems.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const rows: AnkiRow[] = [];
  for (const card of [...cards].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (seen.has(card.itemId)) continue;
    seen.add(card.itemId);
    const row =
      card.itemKind === 'word'
        ? wordRow(card, words)
        : card.itemKind === 'chunk'
          ? chunkRow(card, chunks)
          : card.itemKind === 'custom' || card.itemKind === 'sentence'
            ? customRow(card, customs)
            : null;
    if (row) rows.push(row);
  }
  return rows;
}

function field(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function toAnkiCsv(rows: readonly AnkiRow[]): string {
  const lines = rows.map((row) => [row.front, row.back, row.audio, row.tags].map(field).join(','));
  return `${[...HEADER, ...lines].join('\n')}\n`;
}
