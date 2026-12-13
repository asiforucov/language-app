import MiniSearch from 'minisearch';
import type { ContentLoader } from './content-loader';
import type { Chunk, GrammarPoint, Story, Word } from './schemas';
import { CEFR_LEVELS } from '@/engine/taxonomy';
import { foldAz } from '@/lib/text';

export type SearchKind = 'word' | 'chunk' | 'grammar' | 'unit' | 'story';

export interface SearchDoc {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  text: string;
  to: string;
  level: string;
}

export interface SearchHit {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  to: string;
  level: string;
  score: number;
}

export interface SearchIndex {
  search(query: string, limit?: number): SearchHit[];
  size: number;
}

export function buildSearchIndex(docs: readonly SearchDoc[]): SearchIndex {
  const engine = new MiniSearch<SearchDoc>({
    fields: ['title', 'subtitle', 'text'],
    storeFields: ['kind', 'title', 'subtitle', 'to', 'level'],
    processTerm: (term) => foldAz(term),
    searchOptions: {
      prefix: true,
      fuzzy: (term) => (term.length > 4 ? 0.15 : false),
      boost: { title: 3, subtitle: 1.5 },
      combineWith: 'AND',
    },
  });
  engine.addAll(docs.map((doc) => ({ ...doc })));
  return {
    size: docs.length,
    search(query, limit = 20) {
      if (foldAz(query).trim() === '') return [];
      return engine
        .search(query)
        .slice(0, limit)
        .map((hit) => ({
          id: hit.id as string,
          kind: hit['kind'] as SearchKind,
          title: hit['title'] as string,
          subtitle: hit['subtitle'] as string,
          to: hit['to'] as string,
          level: hit['level'] as string,
          score: hit.score,
        }));
    },
  };
}

export function wordDoc(word: Word): SearchDoc {
  return {
    id: word.id,
    kind: 'word',
    title: word.lemma,
    subtitle: word.senses.flatMap((sense) => sense.meaningAz).join(', '),
    text: [
      ...Object.values(word.forms ?? {}),
      ...(word.collocations ?? []),
      ...(word.family ?? []),
      ...word.senses.flatMap((sense) => sense.examples.map((example) => example.en)),
    ].join(' '),
    to: `/words/${word.id}`,
    level: word.cefr,
  };
}

export function chunkDoc(chunk: Chunk): SearchDoc {
  return {
    id: chunk.id,
    kind: 'chunk',
    title: chunk.text,
    subtitle: chunk.meaningAz,
    text: chunk.examples.map((example) => example.en).join(' '),
    to: `/words/${chunk.id}`,
    level: chunk.cefr,
  };
}

export function grammarDoc(point: GrammarPoint): SearchDoc {
  return {
    id: point.id,
    kind: 'grammar',
    title: point.titleAz,
    subtitle: point.summaryAz,
    text: point.titleEn,
    to: `/grammar/${point.id}`,
    level: point.cefr,
  };
}

export function storyDoc(story: Story): SearchDoc {
  return {
    id: story.id,
    kind: 'story',
    title: story.titleAz,
    subtitle: story.titleEn,
    text: story.pages.flatMap((page) => page.paragraphs.map((paragraph) => paragraph.en)).join(' '),
    to: `/lab/read/${story.id}`,
    level: story.level,
  };
}

export async function loadSearchDocs(
  loader: Pick<ContentLoader, 'words' | 'chunks' | 'grammar' | 'stories' | 'unitSummaries'>,
): Promise<SearchDoc[]> {
  const [words, chunks, grammar, stories, units] = await Promise.all([
    Promise.all(CEFR_LEVELS.map((level) => loader.words(level))),
    Promise.all(CEFR_LEVELS.map((level) => loader.chunks(level))),
    Promise.all(CEFR_LEVELS.map((level) => loader.grammar(level))),
    Promise.all(CEFR_LEVELS.map((level) => loader.stories(level))),
    loader.unitSummaries(),
  ]);
  return [
    ...words.flat().map(wordDoc),
    ...chunks.flat().map(chunkDoc),
    ...grammar.flat().map(grammarDoc),
    ...stories.flat().map(storyDoc),
    ...units.map((unit): SearchDoc => ({
      id: unit.id,
      kind: 'unit',
      title: unit.titleAz,
      subtitle: unit.canDoAz,
      text: unit.titleEn,
      to: `/unit/${unit.id}`,
      level: unit.level,
    })),
  ];
}
