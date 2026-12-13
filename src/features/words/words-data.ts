import type { ContentLoader } from '@/data/content-loader';
import type { NarDb } from '@/data/db';
import type { Card, Chunk, CustomItem, ListRow, ReviewLogRow, Word } from '@/data/schemas';
import { createItemCards } from '@/engine/srs';
import { CEFR_LEVELS, type CefrLevel } from '@/engine/taxonomy';
import { foldAz } from '@/lib/text';
import { buildEntries, STARRED_LIST, type WordEntry } from './word-bank';

export interface Bank {
  entries: WordEntry[];
  words: Map<string, Word>;
  chunks: Map<string, Chunk>;
  customs: Map<string, CustomItem>;
  lists: ListRow[];
}

export async function loadBank(
  db: NarDb,
  loader: Pick<ContentLoader, 'words' | 'chunks'>,
): Promise<Bank> {
  const [words, chunks, customs, cards, listItems, lists] = await Promise.all([
    Promise.all(CEFR_LEVELS.map((level) => loader.words(level))),
    Promise.all(CEFR_LEVELS.map((level) => loader.chunks(level))),
    db.customItems.toArray(),
    db.cards.toArray(),
    db.listItems.toArray(),
    db.lists.toArray(),
  ]);
  const allWords = words.flat();
  const allChunks = chunks.flat();
  return {
    entries: buildEntries({ words: allWords, chunks: allChunks, customs, cards, listItems }),
    words: new Map(allWords.map((word) => [word.id, word])),
    chunks: new Map(allChunks.map((chunk) => [chunk.id, chunk])),
    customs: new Map(customs.map((item) => [item.id, item])),
    lists: lists.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

export function newId(prefix: string, now: Date): string {
  const salt = Math.floor(Math.random() * 36 ** 3)
    .toString(36)
    .padStart(3, '0');
  return `${prefix}-${now.getTime().toString(36)}${salt}`;
}

export async function addItemCards(
  db: NarDb,
  itemId: string,
  kind: Card['itemKind'],
  level: CefrLevel,
  now: Date,
): Promise<number> {
  const existing = new Set(await db.cards.where('itemId').equals(itemId).primaryKeys());
  const fresh = createItemCards(itemId, kind, level, now).filter((card) => !existing.has(card.id));
  await db.cards.bulkAdd(fresh);
  return fresh.length;
}

export type CustomKind = 'custom' | 'sentence';

export interface CustomInput {
  kind: CustomKind;
  front: string;
  back: string;
  example?: string;
}

function squash(value: string): string {
  return foldAz(value)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function findDuplicate(
  customs: Iterable<CustomItem>,
  kind: CustomKind,
  front: string,
): CustomItem | undefined {
  const wanted = squash(front);
  for (const item of customs) {
    const sameKind = item.id.startsWith('se-') === (kind === 'sentence');
    if (sameKind && squash(item.front) === wanted) return item;
  }
  return undefined;
}

export async function createCustom(
  db: NarDb,
  input: CustomInput,
  level: CefrLevel,
  now: Date,
): Promise<CustomItem> {
  const example = input.example?.trim();
  const item: CustomItem = {
    id: newId(input.kind === 'sentence' ? 'se' : 'cu', now),
    front: input.front.trim(),
    back: input.back.trim(),
    ...(example ? { example } : {}),
    createdAt: now.toISOString(),
  };
  await db.transaction('rw', [db.customItems, db.cards], async () => {
    await db.customItems.add(item);
    await db.cards.bulkAdd(createItemCards(item.id, input.kind, level, now));
  });
  return item;
}

export async function mineSentence(
  db: NarDb,
  pair: { en: string; az: string },
  level: CefrLevel,
  now: Date,
): Promise<'added' | 'exists'> {
  const existing = findDuplicate(await db.customItems.toArray(), 'sentence', pair.en);
  if (existing) return 'exists';
  await createCustom(db, { kind: 'sentence', front: pair.en, back: pair.az }, level, now);
  return 'added';
}

export async function deleteCustom(db: NarDb, itemId: string): Promise<void> {
  await db.transaction('rw', [db.customItems, db.cards, db.listItems, db.notes], async () => {
    await db.customItems.delete(itemId);
    await db.cards.where('itemId').equals(itemId).delete();
    await db.listItems.where('itemId').equals(itemId).delete();
    await db.notes.where('targetId').equals(itemId).delete();
  });
}

export async function setMembership(
  db: NarDb,
  listId: string,
  itemId: string,
  on: boolean,
  now: Date,
): Promise<void> {
  if (on) await db.listItems.put({ listId, itemId, addedAt: now.toISOString() });
  else await db.listItems.delete([listId, itemId]);
}

export function toggleStar(db: NarDb, itemId: string, on: boolean, now: Date): Promise<void> {
  return setMembership(db, STARRED_LIST, itemId, on, now);
}

export async function createList(db: NarDb, name: string, now: Date): Promise<ListRow | null> {
  const clean = name.trim();
  if (clean === '') return null;
  const taken = (await db.lists.toArray()).some((row) => squash(row.name) === squash(clean));
  if (taken) return null;
  const row: ListRow = { id: newId('ls', now), name: clean, createdAt: now.toISOString() };
  await db.lists.add(row);
  return row;
}

export async function renameList(db: NarDb, id: string, name: string): Promise<boolean> {
  const clean = name.trim();
  if (clean === '') return false;
  const others = (await db.lists.toArray()).filter((row) => row.id !== id);
  if (others.some((row) => squash(row.name) === squash(clean))) return false;
  await db.lists.update(id, { name: clean });
  return true;
}

export async function deleteList(db: NarDb, id: string): Promise<void> {
  await db.transaction('rw', [db.lists, db.listItems], async () => {
    await db.listItems.where('listId').equals(id).delete();
    await db.lists.delete(id);
  });
}

export async function loadNote(db: NarDb, targetId: string): Promise<string> {
  return (await db.notes.where('targetId').equals(targetId).first())?.text ?? '';
}

export async function saveNote(
  db: NarDb,
  targetId: string,
  text: string,
  now: Date,
): Promise<void> {
  const clean = text.trim();
  const existing = await db.notes.where('targetId').equals(targetId).first();
  if (clean === '') {
    if (existing?.id !== undefined) await db.notes.delete(existing.id);
    return;
  }
  await db.notes.put({
    ...(existing?.id !== undefined ? { id: existing.id } : {}),
    targetId,
    text: clean,
    updatedAt: now.toISOString(),
  });
}

export async function loadHistory(
  db: NarDb,
  cardIds: readonly string[],
  limit = 8,
): Promise<ReviewLogRow[]> {
  if (cardIds.length === 0) return [];
  const rows = await db.reviewLogs
    .where('cardId')
    .anyOf([...cardIds])
    .toArray();
  return rows.sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, limit);
}

export async function listItemIds(db: NarDb, listId: string): Promise<string[]> {
  return (await db.listItems.where('listId').equals(listId).toArray()).map((row) => row.itemId);
}
