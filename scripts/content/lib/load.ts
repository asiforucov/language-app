import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { z, type ZodType } from 'zod';
import {
  achievementSchema,
  checkpointSchema,
  chunkSchema,
  dialogueSchema,
  factSchema,
  grammarSchema,
  irregularVerbSchema,
  levelSchema,
  minimalPairSetSchema,
  phrasalVerbSchema,
  placementItemSchema,
  questSchema,
  readingSchema,
  resourceSchema,
  storySchema,
  toolkitSchema,
  unitSchema,
  wordSchema,
  type Achievement,
  type Checkpoint,
  type Chunk,
  type Dialogue,
  type Fact,
  type GrammarPoint,
  type IrregularVerb,
  type Level,
  type MinimalPairSet,
  type PhrasalVerb,
  type PlacementItem,
  type Quest,
  type Reading,
  type Resource,
  type Story,
  type Toolkit,
  type UnitBundle,
  type Word,
} from '@/data/schemas';
import { CEFR_LEVELS, type CefrLevel } from '@/engine/taxonomy';
import { findForbiddenKeys } from './scan';
import { issue, type Issue } from './types';

export interface Entry<T> {
  item: T;
  file: string;
}

export const functionWordsSchema = z.strictObject({
  groups: z.array(
    z.strictObject({
      unitId: z.string().regex(/^u-(?:a0|a1|a2|b1|b2|c1)-\d{2}$/),
      words: z.array(z.string().min(1)).min(1),
    }),
  ),
});

export const functionWordGroupSchema = functionWordsSchema.shape.groups.element;

export const properNamesSchema = z.strictObject({ names: z.array(z.string().min(1)) });

export interface Loaded {
  root: string;
  levels: Entry<Level>[];
  units: Entry<UnitBundle>[];
  words: Entry<Word>[];
  chunks: Entry<Chunk>[];
  grammar: Entry<GrammarPoint>[];
  stories: Entry<Story>[];
  dialogues: Entry<Dialogue>[];
  readings: Entry<Reading>[];
  resources: Entry<Resource>[];
  minimalPairs: Entry<MinimalPairSet>[];
  placement: Entry<PlacementItem>[];
  achievements: Entry<Achievement>[];
  quests: Entry<Quest>[];
  checkpoints: Entry<Checkpoint>[];
  toolkits: Entry<Toolkit>[];
  irregularVerbs: Entry<IrregularVerb>[];
  phrasalVerbs: Entry<PhrasalVerb>[];
  facts: Entry<Fact>[];
  functionWords: { unitId: string; words: string[] }[];
  properNames: string[];
  fileCount: number;
  issues: Issue[];
}

interface Route {
  folder: string | null;
  file?: string;
  schema: ZodType;
  store: (loaded: Loaded, item: unknown, file: string) => void;
  levelFolders: boolean;
}

function push<T>(list: Entry<T>[], item: unknown, file: string): void {
  list.push({ item: item as T, file });
}

const ROUTES: Route[] = [
  { folder: null, file: 'levels.json', schema: levelSchema, levelFolders: false, store: (l, i, f) => push(l.levels, i, f) },
  { folder: 'units', schema: unitSchema, levelFolders: true, store: (l, i, f) => push(l.units, i, f) },
  { folder: 'words', schema: wordSchema, levelFolders: true, store: (l, i, f) => push(l.words, i, f) },
  { folder: 'chunks', schema: chunkSchema, levelFolders: true, store: (l, i, f) => push(l.chunks, i, f) },
  { folder: 'grammar', schema: grammarSchema, levelFolders: true, store: (l, i, f) => push(l.grammar, i, f) },
  { folder: 'stories', schema: storySchema, levelFolders: true, store: (l, i, f) => push(l.stories, i, f) },
  { folder: 'dialogues', schema: dialogueSchema, levelFolders: true, store: (l, i, f) => push(l.dialogues, i, f) },
  { folder: 'readings', schema: readingSchema, levelFolders: true, store: (l, i, f) => push(l.readings, i, f) },
  { folder: 'resources', schema: resourceSchema, levelFolders: false, store: (l, i, f) => push(l.resources, i, f) },
  { folder: null, file: 'minimal-pairs.json', schema: minimalPairSetSchema, levelFolders: false, store: (l, i, f) => push(l.minimalPairs, i, f) },
  {
    folder: null,
    file: 'function-words.json',
    schema: functionWordsSchema,
    levelFolders: false,
    store: (l, i) => {
      l.functionWords.push(...(i as z.infer<typeof functionWordsSchema>).groups);
    },
  },
  {
    folder: null,
    file: 'proper-names.json',
    schema: properNamesSchema,
    levelFolders: false,
    store: (l, i) => {
      l.properNames.push(...(i as z.infer<typeof properNamesSchema>).names.map((name) => name.toLowerCase()));
    },
  },
];

const EXTRA_ROUTES: Route[] = [
  {
    folder: null,
    file: 'irregular-verbs.json',
    schema: irregularVerbSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.irregularVerbs, i, f),
  },
  {
    folder: null,
    file: 'phrasal-verbs.json',
    schema: phrasalVerbSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.phrasalVerbs, i, f),
  },
  {
    folder: null,
    file: 'facts.json',
    schema: factSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.facts, i, f),
  },
  {
    folder: null,
    file: 'achievements.json',
    schema: achievementSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.achievements, i, f),
  },
  {
    folder: null,
    file: 'quests.json',
    schema: questSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.quests, i, f),
  },
  {
    folder: 'toolkits',
    schema: toolkitSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.toolkits, i, f),
  },
  {
    folder: 'checkpoints',
    schema: checkpointSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.checkpoints, i, f),
  },
  {
    folder: 'placement',
    schema: placementItemSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.placement, i, f),
  },
  {
    folder: 'minimal-pairs',
    schema: minimalPairSetSchema,
    levelFolders: false,
    store: (l, i, f) => push(l.minimalPairs, i, f),
  },
  {
    folder: 'function-words',
    schema: functionWordGroupSchema,
    levelFolders: false,
    store: (l, i) => {
      l.functionWords.push(i as z.infer<typeof functionWordGroupSchema>);
    },
  },
  {
    folder: 'proper-names',
    schema: properNamesSchema,
    levelFolders: false,
    store: (l, i) => {
      l.properNames.push(...(i as z.infer<typeof properNamesSchema>).names.map((name) => name.toLowerCase()));
    },
  },
];
ROUTES.push(...EXTRA_ROUTES);

const TOLERATED_FILES = new Set(['.DS_Store']);

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir).sort()) {
    if (TOLERATED_FILES.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
}

function findRoute(rel: string): Route | undefined {
  const parts = rel.split('/');
  return ROUTES.find((route) =>
    route.file ? rel === route.file : route.folder !== null && parts[0] === route.folder && parts.length >= 2,
  );
}

function isCefr(value: string | undefined): value is CefrLevel {
  return CEFR_LEVELS.some((level) => level.toLowerCase() === value);
}

export function folderLevel(rel: string): CefrLevel | undefined {
  const folder = rel.split('/')[1]?.toLowerCase();
  return isCefr(folder) ? (folder.toUpperCase() as CefrLevel) : undefined;
}

export function loadContent(root: string): Loaded {
  const loaded: Loaded = {
    root,
    levels: [],
    units: [],
    words: [],
    chunks: [],
    grammar: [],
    stories: [],
    dialogues: [],
    readings: [],
    resources: [],
    minimalPairs: [],
    placement: [],
    achievements: [],
    quests: [],
    checkpoints: [],
    toolkits: [],
    irregularVerbs: [],
    phrasalVerbs: [],
    facts: [],
    functionWords: [],
    properNames: [],
    fileCount: 0,
    issues: [],
  };
  const files: string[] = [];
  walk(root, files);

  for (const full of files) {
    const rel = relative(root, full).split(sep).join('/');
    loaded.fileCount += 1;
    if (!rel.endsWith('.json')) {
      loaded.issues.push(issue('warning', 'file.unclassified', rel, 'Not a JSON file; ignored'));
      continue;
    }
    const route = findRoute(rel);
    if (!route) {
      loaded.issues.push(
        issue('warning', 'file.unclassified', rel, 'No schema is registered for this content file yet'),
      );
      continue;
    }
    if (route.levelFolders && folderLevel(rel) === undefined) {
      loaded.issues.push(
        issue('error', 'file.location', rel, `Expected ${route.folder}/<level>/<file>.json with a CEFR level folder`),
      );
      continue;
    }
    let data: unknown;
    try {
      data = JSON.parse(readFileSync(full, 'utf8'));
    } catch (error) {
      loaded.issues.push(
        issue('error', 'json.syntax', rel, error instanceof Error ? error.message : 'Invalid JSON'),
      );
      continue;
    }
    for (const key of findForbiddenKeys(data)) {
      loaded.issues.push(
        issue('error', 'content.forbidden-field', rel, `Field "${key}" is not allowed in content (no lyrics, scripts or transcripts)`, key),
      );
    }
    const isListFile =
      route.file === 'levels.json' ||
      route.file === 'minimal-pairs.json' ||
      route.file === 'achievements.json' ||
      route.file === 'quests.json' ||
      route.file === 'irregular-verbs.json' ||
      route.file === 'phrasal-verbs.json' ||
      route.file === 'facts.json' ||
      route.folder !== null;
    const items = Array.isArray(data) && isListFile ? (data as unknown[]) : [data];
    items.forEach((raw, index) => {
      const parsed = route.schema.safeParse(raw);
      if (!parsed.success) {
        for (const problem of parsed.error.issues.slice(0, 8)) {
          loaded.issues.push(
            issue(
              'error',
              'schema',
              rel,
              problem.message,
              [index, ...problem.path].map(String).join('.'),
            ),
          );
        }
        return;
      }
      route.store(loaded, parsed.data, rel);
    });
  }
  return loaded;
}
