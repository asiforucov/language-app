import type { Dialogue, Exercise, Lesson } from '@/data/schemas';
import { createRng } from '@/engine/rng';
import type { DictKey } from '@/i18n/dictionary';
import {
  dictationSet,
  minimalPairSet,
  NUMBER_KINDS,
  numbersSet,
  poolSet,
  type DictationKind,
  type NumberKind,
} from './generators';
import type { LabTexts } from './lab-data';
import { SOUNDS } from './sounds';

export interface BuiltPractice {
  title: DictKey;
  exercises: Exercise[];
  steps?: Lesson['steps'];
  dialogues?: readonly Dialogue[];
}

const DICTATION_KINDS: readonly DictationKind[] = ['word', 'sentence', 'paragraph'];
const DICTATION_COUNT: Record<DictationKind, number> = { word: 10, sentence: 8, paragraph: 4 };

function pick<T extends string>(options: readonly T[], value: string | null, fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

function listen(
  tool: string,
  kind: string | null,
  texts: LabTexts,
  seed: string,
): BuiltPractice | null {
  switch (tool) {
    case 'dictation': {
      const chosen = pick(DICTATION_KINDS, kind, 'sentence');
      return {
        title: 'labs.dictation.title',
        exercises: dictationSet(texts, chosen, DICTATION_COUNT[chosen], seed),
      };
    }
    case 'numbers': {
      const chosen: NumberKind = pick(NUMBER_KINDS, kind, 'price');
      return {
        title: 'labs.numbers.title',
        exercises: numbersSet(chosen, 6, seed, texts.level),
      };
    }
    case 'pairs':
      return {
        title: 'labs.pairs.title',
        exercises: minimalPairSet(texts.pairSets, 10, seed),
      };
    case 'episode': {
      const dialogue = dialogueFor(texts, kind, false, seed);
      if (!dialogue) return { title: 'labs.episodes.title', exercises: [] };
      const lines = dialogue.lines.filter((line) => line.en.split(/\s+/).length >= 3);
      const line = createRng(seed).pick(lines.length > 0 ? lines : dialogue.lines);
      const exercise: Exercise = {
        id: `lab-episode-${dialogue.id}-${seed}`,
        cefr: dialogue.level,
        skill: 'listening',
        strand: 'input',
        targets: line.chunkIds ?? [],
        difficulty: 2,
        explainAz: line.az,
        type: 'dictation',
        text: line.en,
      };
      return {
        title: 'labs.episodes.title',
        exercises: [exercise],
        dialogues: [dialogue],
        steps: [
          { type: 'dialogue', dialogueId: dialogue.id, mode: 'listen' },
          { type: 'exercise', exerciseId: exercise.id },
        ],
      };
    }
    case 'choose':
      return {
        title: 'labs.choose.title',
        exercises: poolSet(texts.pool, ['listen-pick', 'listen-type', 'dictation'], 10, seed),
      };
    default:
      return null;
  }
}

export function soundPairs(
  kind: string | null,
  seed: string,
  count = 10,
  accept?: (pair: readonly [string, string]) => boolean,
): Exercise[] {
  const sounds = SOUNDS.filter((sound) => sound.pairs.length > 0);
  const wanted = sounds.filter((sound) => sound.id === kind);
  const chosen = wanted.length > 0 ? wanted : sounds;
  const rng = createRng(seed);
  const items = chosen
    .flatMap((sound) => sound.pairs.map((pair) => ({ sound, pair })))
    .filter(({ pair }) => accept === undefined || accept(pair));
  const rounds = items.length >= 8 ? 1 : 2;
  return rng
    .sample(Array.from({ length: rounds }, () => items).flat(), count)
    .map(({ sound, pair }, index) => ({
      id: `lab-sound-${sound.id}-${seed}-${index + 1}`,
      cefr: 'A1' as const,
      skill: 'listening' as const,
      strand: 'input' as const,
      targets: [],
      difficulty: 2 as const,
      explainAz: `${pair[0]} və ${pair[1]}: ${sound.tipAz}`,
      ...(sound.tag ? { errorTags: [sound.tag] } : {}),
      type: 'minimal-pair' as const,
      pair: [pair[0], pair[1]] as [string, string],
      target: rng.pick([0, 1] as const),
    }));
}

function pronounce(
  tool: string,
  kind: string | null,
  texts: LabTexts,
  seed: string,
): BuiltPractice | null {
  if (tool === 'pairs') return { title: 'labs.pairs.title', exercises: soundPairs(kind, seed) };
  if (tool === 'stress') {
    return {
      title: 'labs.pronounce.stressTitle',
      exercises: poolSet(texts.pool, ['stress-tap'], 10, seed),
    };
  }
  return null;
}

function dialogueFor(
  texts: LabTexts,
  kind: string | null,
  needsRole: boolean,
  seed: string,
): Dialogue | null {
  const usable = texts.dialogues.filter(
    (dialogue) => !needsRole || dialogue.roleplay !== undefined,
  );
  return (
    usable.find((dialogue) => dialogue.id === kind) ??
    (usable.length > 0 ? createRng(seed).pick(usable) : null)
  );
}

function speaking(
  tool: string,
  kind: string | null,
  texts: LabTexts,
  seed: string,
): BuiltPractice | null {
  const base = {
    cefr: texts.level,
    skill: 'speaking' as const,
    strand: 'output' as const,
  };
  switch (tool) {
    case 'say':
      return {
        title: 'labs.speak.say',
        exercises: createRng(seed)
          .sample(
            texts.chunks.filter((chunk) => chunk.text.split(/\s+/).length >= 2),
            8,
          )
          .map((chunk, index) => ({
            ...base,
            id: `lab-say-${seed}-${index + 1}`,
            targets: [chunk.id],
            difficulty: 2 as const,
            explainAz: `${chunk.text}: ${chunk.az}`,
            type: 'speak-aloud' as const,
            en: chunk.text,
            az: chunk.az,
            chunkIds: [chunk.id],
            reveal: true,
          })),
      };
    case 'talk':
      return {
        title: 'labs.speak.talk',
        exercises: poolSet(texts.pool, ['timed-talk'], 1, seed),
      };
    case 'roleplay':
    case 'shadow': {
      const dialogue = dialogueFor(texts, kind, tool === 'roleplay', seed);
      if (!dialogue) return { title: 'labs.speak.roleplay', exercises: [] };
      const learner = tool === 'roleplay' ? dialogue.roleplay?.learnerSpeaker : undefined;
      const lines = dialogue.lines.filter(
        (line) => learner === undefined || line.speaker === learner,
      );
      const chunkIds = [...new Set(lines.flatMap((line) => line.chunkIds ?? []))];
      const exercise: Exercise = {
        ...base,
        id: `lab-${tool}-${dialogue.id}-${seed}`,
        targets: chunkIds,
        difficulty: 2,
        explainAz: dialogue.scenarioAz,
        type: 'shadow',
        lineIds: lines.map((line) => line.id),
      };
      return {
        title: tool === 'roleplay' ? 'labs.speak.roleplay' : 'labs.speak.shadow',
        exercises: [exercise],
        dialogues: [dialogue],
        steps: [
          {
            type: 'dialogue',
            dialogueId: dialogue.id,
            mode: tool === 'roleplay' ? 'roleplay' : 'shadow',
          },
          { type: 'exercise', exerciseId: exercise.id },
        ],
      };
    }
    default:
      return null;
  }
}

function write(tool: string, texts: LabTexts, seed: string): BuiltPractice | null {
  if (tool !== 'sentences') return null;
  return {
    title: 'labs.write.step1',
    exercises: poolSet(
      texts.pool,
      ['build-sentence', 'reorder', 'transform', 'cloze-type', 'error-correct'],
      10,
      seed,
    ),
  };
}

export function buildPractice(
  lab: string,
  tool: string,
  kind: string | null,
  texts: LabTexts,
  seed: string,
): BuiltPractice | null {
  if (lab === 'listen') return listen(tool, kind, texts, seed);
  if (lab === 'write') return write(tool, texts, seed);
  if (lab === 'pronounce') return pronounce(tool, kind, texts, seed);
  if (lab === 'speak') return speaking(tool, kind, texts, seed);
  return null;
}
