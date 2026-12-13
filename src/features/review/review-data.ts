import '@/i18n/dict/lesson';
import { content } from '@/data/content-loader';
import type { Chunk, CustomItem, GrammarPoint, Word } from '@/data/schemas';
import type { ReviewSources } from '@/engine/review-format';
import { CEFR_LEVELS } from '@/engine/taxonomy';
import type { ContentLookup } from '../lesson/lesson-env';

export interface ReviewData {
  lookup: ContentLookup;
  sources: ReviewSources;
}

export function buildReviewData(
  words: readonly Word[],
  chunks: readonly Chunk[],
  grammar: readonly GrammarPoint[],
  customs: readonly CustomItem[] = [],
): ReviewData {
  const wordMap = new Map(words.map((word) => [word.id, word]));
  const chunkMap = new Map(chunks.map((chunk) => [chunk.id, chunk]));
  const customMap = new Map(customs.map((item) => [item.id, item]));
  const byLevel = new Map<string, Word[]>();
  for (const word of words) byLevel.set(word.cefr, [...(byLevel.get(word.cefr) ?? []), word]);

  const sense: ReviewSources['sense'] = (itemId) => {
    const [id, number] = itemId.split('#');
    const word = wordMap.get(id ?? '');
    const found = word?.senses.find((candidate) => candidate.n === Number(number));
    return word && found ? { word, sense: found } : undefined;
  };

  const sources: ReviewSources = {
    sense,
    chunk: (itemId) => chunkMap.get(itemId),
    custom: (itemId) => customMap.get(itemId),
    neighboursOf(itemId) {
      if (customMap.has(itemId)) {
        return customs
          .filter((item) => item.id !== itemId)
          .map((item) => ({ lemma: item.front, meaningAz: item.back }));
      }
      const own = itemId.split('#')[0] ?? '';
      const level = wordMap.get(own)?.cefr ?? chunkMap.get(itemId)?.cefr ?? 'A0';
      return (byLevel.get(level) ?? [])
        .filter((word) => word.id !== own)
        .map((word) => ({
          lemma: word.lemma,
          meaningAz: word.senses[0]?.meaningAz[0] ?? '',
          ...(word.image?.kind === 'emoji' ? { image: word.image.value } : {}),
        }));
    },
  };

  const lookup: ContentLookup = {
    words: wordMap,
    chunks: chunkMap,
    grammar: new Map(grammar.map((point) => [point.id, point])),
    story: null,
    dialogues: [],
    notes: [BREATH_NOTE, CATCH_UP_NOTE],
    sense,
  };
  return { lookup, sources };
}

export const BREATH_NOTE_ID = 'n-a0-00-1';
export const CATCH_UP_NOTE_ID = 'n-a0-00-2';

const BREATH_NOTE = {
  id: BREATH_NOTE_ID,
  kind: 'break' as const,
  titleAz: 'Bir nəfəs al',
  textAz:
    'Bir dövrəni bitirdin. Suyundan bir qurtum iç, çiyinlərini boşalt. Hazır olanda davam et.',
};

const CATCH_UP_NOTE = {
  id: CATCH_UP_NOTE_ID,
  kind: 'break' as const,
  titleAz: 'Bir az ara olub, eybi yoxdur',
  textAz:
    'Təkrarları bir neçə günə böldük. Bu gün unutma riski ən yüksək olanlardan başlayırıq, qalanı sonra gələcək.',
};

export async function loadReviewData(customs: readonly CustomItem[] = []): Promise<ReviewData> {
  const [words, chunks, grammar] = await Promise.all([
    Promise.all(CEFR_LEVELS.map((level) => content.words(level))),
    Promise.all(CEFR_LEVELS.map((level) => content.chunks(level))),
    Promise.all(CEFR_LEVELS.map((level) => content.grammar(level))),
  ]);
  return buildReviewData(words.flat(), chunks.flat(), grammar.flat(), customs);
}
