import type {
  Chunk,
  Dialogue,
  Exercise,
  PlacementItem,
  Story,
  UnitBundle,
  Word,
} from '@/data/schemas';
import { correctText, promptAudio } from '@/features/lesson/exercise-meta';
import { normalizeSpoken } from './clip-key';
import { isSpeaker, type Speaker } from './voices';

export interface ClipSpec {
  text: string;
  speaker: Speaker;
}

export interface UnitAudioSource {
  unit: UnitBundle;
  words: ReadonlyMap<string, Word>;
  chunks: ReadonlyMap<string, Chunk>;
  stories: ReadonlyMap<string, Story>;
  dialogues: ReadonlyMap<string, Dialogue>;
}

export const ACCENT_SAMPLE = 'Hello, my name is Kamran.';

class ClipList {
  private readonly order: string[] = [];
  private readonly byText = new Map<string, ClipSpec>();

  add(text: string | null | undefined, speaker: Speaker = 'narrator'): void {
    if (!text) return;
    const spoken = normalizeSpoken(text);
    if (spoken === '' || !/[A-Za-z]/.test(spoken)) return;
    const known = this.byText.get(spoken);
    if (!known) {
      this.order.push(spoken);
      this.byText.set(spoken, { text: spoken, speaker });
    } else if (known.speaker === 'narrator' && speaker !== 'narrator') {
      known.speaker = speaker;
    }
  }

  list(): ClipSpec[] {
    return this.order.flatMap((text) => {
      const clip = this.byText.get(text);
      return clip ? [clip] : [];
    });
  }
}

function speakerOf(value: string | undefined): Speaker {
  return value !== undefined && isSpeaker(value) ? value : 'narrator';
}

function exerciseTexts(exercise: Exercise, list: ClipList): void {
  list.add(promptAudio(exercise));
  list.add(correctText(exercise));
  if (exercise.type === 'minimal-pair') {
    list.add(exercise.pair[0]);
    list.add(exercise.pair[1]);
  }
  if (exercise.type === 'dictation') list.add(exercise.text);
}

function addWord(word: Word | undefined, senseNumber: number | null, list: ClipList): void {
  if (!word) return;
  list.add(word.lemma);
  for (const sense of word.senses) {
    if (senseNumber !== null && sense.n !== senseNumber) continue;
    for (const example of sense.examples) list.add(example.en);
  }
}

function addChunk(chunk: Chunk | undefined, list: ClipList): void {
  if (!chunk) return;
  list.add(chunk.text);
  for (const example of chunk.examples) list.add(example.en);
}

export function unitClipSpecs(source: UnitAudioSource): ClipSpec[] {
  const { unit } = source;
  const list = new ClipList();
  const bank = new Map(unit.exercises.map((exercise) => [exercise.id, exercise]));
  for (const lesson of unit.lessons) {
    for (const step of lesson.steps) {
      switch (step.type) {
        case 'intro-word': {
          const [wordId, number] = step.itemId.split('#');
          addWord(source.words.get(wordId ?? ''), Number(number), list);
          break;
        }
        case 'intro-chunk':
          addChunk(source.chunks.get(step.itemId), list);
          break;
        case 'story-page': {
          const page = source.stories.get(step.storyId)?.pages[step.page];
          for (const paragraph of page?.paragraphs ?? []) {
            list.add(paragraph.en, speakerOf(paragraph.speaker));
          }
          break;
        }
        case 'dialogue':
          for (const line of source.dialogues.get(step.dialogueId)?.lines ?? []) {
            list.add(line.en, speakerOf(line.speaker));
          }
          break;
        case 'exercise': {
          const exercise = bank.get(step.exerciseId);
          if (exercise) exerciseTexts(exercise, list);
          break;
        }
        default:
          break;
      }
    }
  }
  for (const wordId of unit.wordIds) addWord(source.words.get(wordId), null, list);
  for (const chunkId of unit.chunkIds) addChunk(source.chunks.get(chunkId), list);
  return list.list();
}

export function placementClipSpecs(items: readonly PlacementItem[]): ClipSpec[] {
  const list = new ClipList();
  list.add(ACCENT_SAMPLE);
  for (const item of items) {
    const exercise = item.exercise;
    if (exercise.type === 'true-false') list.add(exercise.statement);
    else exerciseTexts(exercise, list);
  }
  return list.list();
}
