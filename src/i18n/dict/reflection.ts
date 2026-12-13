import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const reflection = {
  'reflection.title': entry('Həftəlik refleksiya', 'Weekly reflection', 'nav'),
  'reflection.lead': entry(
    'İki sual, bir dəqiqə. Cavabların Statistika səhifəsində toplanır.',
    'Two questions, one minute. Your answers collect on the Stats page.',
    'explanation',
  ),
  'reflection.q1': entry(
    'Bu həftə ingilis dilində özünü nə qədər inamlı hiss etdin?',
    'How confident did you feel in English this week?',
    'instruction',
  ),
  'reflection.scale': entry(
    '1: heç inamlı deyildim, 5: çox inamlı idim',
    '1: not confident at all, 5: very confident',
    'explanation',
  ),
  'reflection.q2': entry(
    'Gələn həftə nəyə diqqət edəcəksən?',
    'What will you focus on next week?',
    'instruction',
  ),
  'reflection.q2.hint': entry('Bir cümlə bəsdir.', 'One sentence is enough.', 'explanation'),
  'reflection.later': entry('Sonra', 'Later', 'nav'),
  'reflection.saved': entry('Refleksiya saxlanıldı', 'Reflection saved', 'system'),
  'reflection.failed': entry(
    'Saxlanmadı. Yenidən cəhd et.',
    "It wasn't saved. Try again.",
    'system',
  ),
  'reflection.history.empty': entry(
    'Hələ cavab yoxdur. Hər bazar günü Bu gün səhifəsində iki sual görünür.',
    'No answers yet. Two questions appear on Today every Sunday.',
    'system',
  ),
  'reflection.history.week': entry('Həftə {date}', 'Week {date}', 'system'),
  'reflection.history.confidence': entry(
    'Özünə inam: {value} / 5',
    'Confidence: {value} of 5',
    'system',
  ),
  'reflection.history.answer': entry(
    'Bu həftənin refleksiyasını doldur',
    'Fill in this week',
    'nav',
  ),
  'reflection.history.thisWeek': entry(
    'Bu həftənin cavabı artıq var.',
    'This week is already answered.',
    'system',
  ),
} as const;

registerDictionary(reflection);
