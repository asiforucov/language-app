import type { Exercise } from '@/data/schemas';
import type { Response } from '@/engine/answer-check';

export function right(exercise: Exercise): Response {
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'mcq-reverse':
    case 'image-pick':
    case 'listen-pick':
    case 'cloze-choice':
    case 'dialogue-choice':
    case 'explain-why':
      return { kind: 'choice', index: exercise.answer };
    case 'minimal-pair':
      return { kind: 'choice', index: exercise.target };
    case 'stress-tap':
      return { kind: 'choice', index: exercise.stressIndex };
    case 'true-false':
      return { kind: 'bool', value: exercise.answer };
    case 'listen-type':
    case 'translate-type':
    case 'cloze-type':
    case 'transform':
      return { kind: 'text', text: exercise.accepted[0] ?? '' };
    case 'dictation':
      return { kind: 'text', text: exercise.accepted?.[0] ?? exercise.text };
    case 'build-sentence':
      return { kind: 'tiles', tiles: [...(exercise.accepted[0] ?? [])] };
    case 'reorder':
      return { kind: 'order', order: [...(exercise.accepted[0] ?? [])] };
    case 'match-pairs':
      return {
        kind: 'pairs',
        pairs: exercise.pairs.map((pair) => [pair[0], pair[1]] as [string, string]),
      };
    case 'error-spot':
      return { kind: 'spot', index: exercise.wrongIndex };
    case 'error-correct':
      return { kind: 'spot', index: exercise.wrongIndex, text: exercise.accepted[0] ?? '' };
    case 'spell-scramble':
      return { kind: 'text', text: exercise.word };
    case 'categorize':
      return {
        kind: 'placement',
        placement: Object.fromEntries(exercise.items.map((item) => [item.text, item.bucket])),
      };
    case 'order-events':
      return { kind: 'order', order: exercise.events.map((_, index) => index) };
    case 'speak-aloud':
    case 'shadow':
    case 'timed-talk':
    case 'free-write':
      return { kind: 'self', rating: 3 };
  }
}

export function wrong(exercise: Exercise): Response | null {
  switch (exercise.type) {
    case 'mcq-meaning':
    case 'mcq-reverse':
    case 'listen-pick':
    case 'cloze-choice':
    case 'dialogue-choice':
    case 'explain-why':
      return { kind: 'choice', index: (exercise.answer + 1) % exercise.options.length };
    case 'image-pick':
      return { kind: 'choice', index: (exercise.answer + 1) % exercise.options.length };
    case 'minimal-pair':
      return { kind: 'choice', index: exercise.target === 0 ? 1 : 0 };
    case 'stress-tap':
      return { kind: 'choice', index: (exercise.stressIndex + 1) % exercise.syllables.length };
    case 'true-false':
      return { kind: 'bool', value: !exercise.answer };
    case 'listen-type':
    case 'translate-type':
    case 'cloze-type':
    case 'spell-scramble':
      return { kind: 'text', text: 'zzzzzz qqqqqq' };
    case 'build-sentence':
      return {
        kind: 'tiles',
        tiles: [...exercise.distractors.slice(0, 1), ...exercise.tiles].reverse(),
      };
    case 'error-spot':
    case 'error-correct':
      return {
        kind: 'spot',
        index: (exercise.wrongIndex + 1) % exercise.tokens.length,
        text: 'zzzzzz',
      };
    default:
      return null;
  }
}
