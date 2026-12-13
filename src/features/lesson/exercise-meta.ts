import type { Exercise } from '@/data/schemas';
import type { Response } from '@/engine/answer-check';
import type { DictKey } from '@/i18n/dictionary';
import type { ExerciseType } from '@/engine/taxonomy';

export const INSTRUCTIONS: Record<ExerciseType, DictKey> = {
  'mcq-meaning': 'ex.mcqMeaning',
  'mcq-reverse': 'ex.mcqReverse',
  'image-pick': 'ex.imagePick',
  'listen-pick': 'ex.listenPick',
  'listen-type': 'ex.listenType',
  dictation: 'ex.dictation',
  'translate-type': 'ex.translateType',
  'cloze-type': 'ex.clozeType',
  'cloze-choice': 'ex.clozeChoice',
  'build-sentence': 'ex.buildSentence',
  reorder: 'ex.reorder',
  'match-pairs': 'ex.matchPairs',
  transform: 'ex.transform',
  'error-spot': 'ex.errorSpot',
  'error-correct': 'ex.errorCorrect',
  categorize: 'ex.categorize',
  'true-false': 'ex.trueFalse',
  'dialogue-choice': 'ex.dialogueChoice',
  'minimal-pair': 'ex.minimalPair',
  'stress-tap': 'ex.stressTap',
  'order-events': 'ex.orderEvents',
  'explain-why': 'ex.explainWhy',
  'spell-scramble': 'ex.spellScramble',
  'speak-aloud': 'ex.speakAloud',
  shadow: 'ex.shadow',
  'timed-talk': 'ex.timedTalk',
  'free-write': 'ex.freeWrite',
};

export function promptAudio(exercise: Exercise): string | null {
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'image-pick':
      return exercise.stem.en;
    case 'listen-pick':
    case 'listen-type':
      return exercise.audioText;
    case 'dictation':
      return exercise.text;
    case 'minimal-pair':
      return exercise.pair[exercise.target];
    case 'stress-tap':
    case 'spell-scramble':
      return exercise.word;
    case 'speak-aloud':
      return exercise.en;
    case 'dialogue-choice':
      return exercise.context.at(-1)?.en ?? null;
    case 'explain-why':
      return exercise.sentence;
    default:
      return null;
  }
}

export function correctText(exercise: Exercise): string | null {
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'image-pick':
      return exercise.stem.en;
    case 'mcq-reverse':
      return exercise.options[exercise.answer] ?? null;
    case 'listen-pick':
      return exercise.options[exercise.answer] ?? exercise.audioText;
    case 'listen-type':
      return exercise.accepted[0] ?? exercise.audioText;
    case 'dictation':
      return exercise.accepted?.[0] ?? exercise.text;
    case 'transform':
      return exercise.accepted[0] ?? null;
    case 'order-events':
      return exercise.events.join(' ');
    case 'translate-type':
    case 'cloze-type':
      return exercise.type === 'cloze-type'
        ? `${exercise.before}${exercise.accepted[0] ?? ''}${exercise.after}`
            .replace(/\s+/g, ' ')
            .trim()
        : (exercise.accepted[0] ?? null);
    case 'cloze-choice':
      return `${exercise.before}${exercise.options[exercise.answer] ?? ''}${exercise.after}`
        .replace(/\s+/g, ' ')
        .trim();
    case 'build-sentence':
      return exercise.accepted[0]?.join(' ') ?? null;
    case 'reorder':
      return (exercise.accepted[0] ?? [])
        .map((position) => exercise.chunks[position] ?? '')
        .join(' ');
    case 'error-spot':
    case 'error-correct': {
      const fixed =
        exercise.type === 'error-correct'
          ? (exercise.accepted[0] ?? '')
          : (exercise.tokens[exercise.wrongIndex] ?? '');
      return exercise.type === 'error-correct'
        ? exercise.tokens
            .map((token, index) => (index === exercise.wrongIndex ? fixed : token))
            .join(' ')
            .replace(/\s+([.,!?])/g, '$1')
        : null;
    }
    case 'minimal-pair':
      return exercise.pair[exercise.target];
    case 'stress-tap':
    case 'spell-scramble':
      return exercise.word;
    case 'speak-aloud':
      return exercise.en;
    case 'explain-why':
      return exercise.sentence;
    case 'dialogue-choice':
      return exercise.options[exercise.answer] ?? null;
    default:
      return null;
  }
}

export function translationFor(exercise: Exercise): string | null {
  switch (exercise.type) {
    case 'cloze-type':
    case 'build-sentence':
      return exercise.az ?? null;
    case 'speak-aloud':
      return exercise.az;
    default:
      return null;
  }
}

export function supportsHints(exercise: Exercise): boolean {
  switch (exercise.type) {
    case 'true-false':
    case 'categorize':
    case 'speak-aloud':
    case 'timed-talk':
    case 'free-write':
    case 'shadow':
      return false;
    case 'stress-tap':
      return exercise.syllables.length > 2;
    default:
      return true;
  }
}

export function expectedMs(type: ExerciseType): number {
  switch (type) {
    case 'translate-type':
    case 'build-sentence':
    case 'cloze-type':
    case 'error-correct':
    case 'dictation':
    case 'transform':
      return 20000;
    case 'speak-aloud':
    case 'timed-talk':
    case 'free-write':
    case 'shadow':
      return 30000;
    case 'match-pairs':
      return 25000;
    default:
      return 8000;
  }
}

export function describeResponse(exercise: Exercise, response: Response): string {
  switch (response.kind) {
    case 'choice': {
      if (exercise.type === 'image-pick') return exercise.options[response.index]?.altAz ?? '';
      if (exercise.type === 'minimal-pair') return exercise.pair[response.index === 0 ? 0 : 1];
      if (exercise.type === 'stress-tap') return exercise.syllables[response.index] ?? '';
      if ('options' in exercise && Array.isArray(exercise.options)) {
        const option: unknown = exercise.options[response.index];
        return typeof option === 'string' ? option : '';
      }
      return String(response.index);
    }
    case 'text':
    case 'write':
      return response.text;
    case 'tiles':
      return response.tiles.join(' ');
    case 'order':
      return response.order.join(',');
    case 'pairs':
      return response.pairs.map((pair) => pair.join('=')).join('; ');
    case 'spot':
      return response.text ? `${response.index}:${response.text}` : String(response.index);
    case 'bool':
      return String(response.value);
    case 'placement':
      return JSON.stringify(response.placement);
    case 'self':
      return `self:${response.rating}`;
  }
}
