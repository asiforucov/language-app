import { CEFR_LEVELS, type CefrLevel } from '@/engine/taxonomy';
import type { ContentManifest, CoreChunk, Credits, UnitSummary } from './content-types';
import type {
  Achievement,
  Checkpoint,
  Chunk,
  Dialogue,
  Exercise,
  Fact,
  GrammarPoint,
  IrregularVerb,
  Level,
  MinimalPairSet,
  PhrasalVerb,
  PlacementItem,
  Quest,
  Reading,
  Resource,
  Sense,
  Story,
  Toolkit,
  UnitBundle,
  UnitNote,
  Word,
} from './schemas';

export type FetchJson = (url: string) => Promise<unknown>;

export interface UnitContext {
  unit: UnitBundle;
  words: Map<string, Word>;
  chunks: Map<string, Chunk>;
  grammar: Map<string, GrammarPoint>;
  story: Story | null;
  dialogues: Dialogue[];
  notes: readonly UnitNote[];
  exercises: Map<string, Exercise>;
  sense(id: string): { word: Word; sense: Sense } | undefined;
}

export interface ContentLoader {
  manifest(): Promise<ContentManifest>;
  levels(): Promise<Level[]>;
  unitSummaries(): Promise<UnitSummary[]>;
  unit(id: string): Promise<UnitBundle | null>;
  words(level: CefrLevel): Promise<Word[]>;
  chunks(level: CefrLevel): Promise<Chunk[]>;
  grammar(level: CefrLevel): Promise<GrammarPoint[]>;
  stories(level: CefrLevel): Promise<Story[]>;
  dialogues(level: CefrLevel): Promise<Dialogue[]>;
  readings(level: CefrLevel): Promise<Reading[]>;
  minimalPairs(): Promise<MinimalPairSet[]>;
  placement(): Promise<PlacementItem[]>;
  resources(): Promise<Resource[]>;
  achievements(): Promise<Achievement[]>;
  quests(): Promise<Quest[]>;
  toolkits(): Promise<Toolkit[]>;
  irregularVerbs(): Promise<IrregularVerb[]>;
  phrasalVerbs(): Promise<PhrasalVerb[]>;
  facts(): Promise<Fact[]>;
  credits(): Promise<Credits>;
  checkpoint(level: CefrLevel): Promise<Checkpoint | null>;
  unitContext(unitId: string): Promise<UnitContext | null>;
}

export function createContentLoader(fetchJson: FetchJson, baseUrl = '/content/'): ContentLoader {
  const cache = new Map<string, Promise<unknown>>();

  const load = <T>(url: string): Promise<T> => {
    let pending = cache.get(url);
    if (!pending) {
      pending = fetchJson(url).catch((error: unknown) => {
        cache.delete(url);
        throw error;
      });
      cache.set(url, pending);
    }
    return pending as Promise<T>;
  };

  const manifest = () => load<ContentManifest>(`${baseUrl}manifest.json`);

  async function chunk<T>(key: string): Promise<T | null> {
    const info = (await manifest()).chunks[key];
    return info ? load<T>(`${baseUrl}${info.file}`) : null;
  }

  async function list<T>(prefix: string, level: CefrLevel): Promise<T[]> {
    return (await chunk<T[]>(`${prefix}.${level.toLowerCase()}`)) ?? [];
  }

  const core = async () => (await chunk<CoreChunk>('core')) ?? { levels: [], units: [] };

  const api: ContentLoader = {
    manifest,
    levels: async () => (await core()).levels,
    unitSummaries: async () => (await core()).units,
    unit: (id) => chunk<UnitBundle>(`unit.${id}`),
    words: (level) => list<Word>('words', level),
    chunks: (level) => list<Chunk>('chunks', level),
    grammar: (level) => list<GrammarPoint>('grammar', level),
    stories: (level) => list<Story>('stories', level),
    dialogues: (level) => list<Dialogue>('dialogues', level),
    readings: (level) => list<Reading>('readings', level),
    minimalPairs: async () => (await chunk<MinimalPairSet[]>('minimal-pairs')) ?? [],
    placement: async () => (await chunk<PlacementItem[]>('placement')) ?? [],
    resources: async () => (await chunk<Resource[]>('resources')) ?? [],
    achievements: async () => (await chunk<Achievement[]>('achievements')) ?? [],
    quests: async () => (await chunk<Quest[]>('quests')) ?? [],
    toolkits: async () => (await chunk<Toolkit[]>('toolkits')) ?? [],
    irregularVerbs: async () => (await chunk<IrregularVerb[]>('irregular-verbs')) ?? [],
    phrasalVerbs: async () => (await chunk<PhrasalVerb[]>('phrasal-verbs')) ?? [],
    facts: async () => (await chunk<Fact[]>('facts')) ?? [],
    credits: async () =>
      (await chunk<Credits>('credits')) ?? { sources: [], assets: [], libraries: [] },
    checkpoint: (level) => chunk<Checkpoint>(`checkpoint.${level.toLowerCase()}`),
    async unitContext(unitId) {
      const unit = await api.unit(unitId);
      if (!unit) return null;
      const upTo = CEFR_LEVELS.slice(0, CEFR_LEVELS.indexOf(unit.level) + 1);
      const [words, chunks, grammar, stories, dialogues] = await Promise.all([
        Promise.all(upTo.map((level) => api.words(level))),
        Promise.all(upTo.map((level) => api.chunks(level))),
        Promise.all(upTo.map((level) => api.grammar(level))),
        api.stories(unit.level),
        api.dialogues(unit.level),
      ]);
      const wordMap = new Map(words.flat().map((word) => [word.id, word]));
      return {
        unit,
        words: wordMap,
        chunks: new Map(chunks.flat().map((item) => [item.id, item])),
        grammar: new Map(grammar.flat().map((item) => [item.id, item])),
        story: stories.find((story) => story.id === unit.storyId) ?? null,
        dialogues: dialogues.filter((dialogue) => unit.dialogueIds.includes(dialogue.id)),
        notes: unit.notes ?? [],
        exercises: new Map(unit.exercises.map((exercise) => [exercise.id, exercise])),
        sense(id) {
          const [wordId, number] = id.split('#');
          const word = wordMap.get(wordId ?? '');
          const sense = word?.senses.find((candidate) => candidate.n === Number(number));
          return word && sense ? { word, sense } : undefined;
        },
      };
    },
  };
  return api;
}

export async function browserFetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${url}: ${response.status}`);
  return response.json();
}

export const content = createContentLoader(browserFetchJson, `${import.meta.env.BASE_URL}content/`);
