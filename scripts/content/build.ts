import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ChunkInfo, ContentManifest, CoreChunk, UnitSummary } from '@/data/content-types';
import { buildCredits } from './credits';
import { collectEmoji, syncEmoji } from './emoji';
import { loadContent, type Entry } from './lib/load';
import { summarise } from './lib/report';

export interface BuiltContent {
  files: { name: string; json: string }[];
  manifest: ContentManifest;
}

function sorted<T extends { id: string }>(entries: Entry<T>[]): T[] {
  return entries.map((entry) => entry.item).sort((a, b) => a.id.localeCompare(b.id));
}

function hash(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 10);
}

export function buildContent(root: string): BuiltContent {
  const loaded = loadContent(root);
  const blocking = summarise(loaded.issues).errors;
  if (blocking.length > 0) {
    throw new Error(
      `Content has ${blocking.length} error(s); run npm run validate:content. First: ${blocking[0]?.file} ${blocking[0]?.message}`,
    );
  }

  const chunks = new Map<string, unknown>();
  const levelOf = (level: string) => level.toLowerCase();

  const units = sorted(loaded.units);
  const unitSummaries: UnitSummary[] = units
    .map((unit) => ({
      id: unit.id,
      level: unit.level,
      order: unit.order,
      titleAz: unit.titleAz,
      titleEn: unit.titleEn,
      canDoAz: unit.canDoAz,
      canDoEn: unit.canDoEn,
      themes: unit.themes,
      estimatedMinutes: unit.estimatedMinutes,
      wordCount: unit.wordIds.length,
      chunkCount: unit.chunkIds.length,
      exerciseCount: unit.exercises.length,
      hasStory: unit.storyId !== undefined,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const core: CoreChunk = { levels: loaded.levels.map((entry) => entry.item), units: unitSummaries };
  chunks.set('core', core);

  const group = <T extends { id: string }>(
    prefix: string,
    entries: Entry<T>[],
    levelKey: (item: T) => string,
  ) => {
    const byLevel = new Map<string, T[]>();
    for (const item of sorted(entries)) {
      const key = `${prefix}.${levelOf(levelKey(item))}`;
      byLevel.set(key, [...(byLevel.get(key) ?? []), item]);
    }
    for (const [key, items] of byLevel) chunks.set(key, items);
  };
  group('words', loaded.words, (word) => (word as { cefr: string }).cefr);
  group('chunks', loaded.chunks, (chunk) => (chunk as { cefr: string }).cefr);
  group('grammar', loaded.grammar, (grammar) => (grammar as { cefr: string }).cefr);
  group('stories', loaded.stories, (story) => (story as { level: string }).level);
  group('dialogues', loaded.dialogues, (dialogue) => (dialogue as { level: string }).level);
  group('readings', loaded.readings, (reading) => (reading as { level: string }).level);

  for (const unit of units) chunks.set(`unit.${unit.id}`, unit);
  chunks.set('minimal-pairs', sorted(loaded.minimalPairs));
  chunks.set('placement', sorted(loaded.placement));
  chunks.set('resources', sorted(loaded.resources));
  chunks.set('achievements', sorted(loaded.achievements));
  chunks.set('quests', sorted(loaded.quests));
  chunks.set('toolkits', sorted(loaded.toolkits));
  chunks.set('irregular-verbs', sorted(loaded.irregularVerbs));
  chunks.set('phrasal-verbs', sorted(loaded.phrasalVerbs));
  chunks.set('facts', sorted(loaded.facts));
  chunks.set('credits', buildCredits(sorted(loaded.words), resolve(root, '..')));
  for (const entry of loaded.checkpoints) {
    chunks.set(`checkpoint.${levelOf(entry.item.level)}`, entry.item);
  }

  const files: { name: string; json: string }[] = [];
  const info: Record<string, ChunkInfo> = {};
  for (const key of [...chunks.keys()].sort()) {
    const json = JSON.stringify(chunks.get(key));
    const name = `${key}.${hash(json)}.json`;
    files.push({ name, json });
    info[key] = { file: name, bytes: Buffer.byteLength(json) };
  }
  const version = hash(Object.values(info).map((entry) => entry.file).join('|'));
  return { files, manifest: { version, chunks: info } };
}

export function writeContent(built: BuiltContent, out: string): void {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const file of built.files) writeFileSync(join(out, file.name), file.json);
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(built.manifest));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const outIndex = process.argv.indexOf('--out');
  const out = outIndex === -1 ? join(process.cwd(), 'dist', 'content') : (process.argv[outIndex + 1] ?? '');
  const built = buildContent(join(process.cwd(), 'content'));
  writeContent(built, out);
  const emoji = syncEmoji(
    collectEmoji(loadContent(join(process.cwd(), 'content'))),
    join(process.cwd(), 'node_modules', '@twemoji', 'svg'),
    join(process.cwd(), 'public', 'emoji'),
  );
  if (emoji.copied + emoji.removed > 0) console.log(`emoji: ${emoji.copied} added, ${emoji.removed} removed`);
  const total = built.files.reduce((sum, file) => sum + Buffer.byteLength(file.json), 0);
  console.log(`content: ${built.files.length} chunks, ${(total / 1024).toFixed(1)} KB, version ${built.manifest.version}`);
}
