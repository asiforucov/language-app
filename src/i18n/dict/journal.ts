import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const journal = {
  'journal.lead': entry(
    'Öz sözlərinlə yaz. İngiliscə yazmaq yazı məşqidir, Azərbaycanca yazmaq isə fikirləri toplamağa kömək edir.',
    'Write in your own words. English is writing practice, Azerbaijani helps you gather your thoughts.',
    'explanation',
  ),
  'journal.new': entry('Yeni qeyd', 'New entry', 'system'),
  'journal.label': entry(
    'Bu gün nə öyrəndin və ya nə düşünürsən?',
    'What did you learn or think about today?',
    'instruction',
  ),
  'journal.lang': entry('Yazı dili', 'Writing language', 'system'),
  'journal.lang.az': entry('Azərbaycanca', 'Azerbaijani', 'system'),
  'journal.lang.en': entry('English', 'English', 'system'),
  'journal.saved': entry('Qeyd saxlanıldı', 'Entry saved', 'system'),
  'journal.failed': entry(
    'Qeyd saxlanmadı. Yenidən cəhd et.',
    "The entry wasn't saved. Try again.",
    'system',
  ),
  'journal.empty': entry(
    'Hələ qeyd yoxdur. İlk cümləni yaz, bir cümlə də bəsdir.',
    'No entries yet. Write the first sentence, one is enough.',
    'system',
  ),
  'journal.count': entry('{count} qeyd', '{count} entries', 'system'),
  'journal.words': entry('{count} söz', '{count} words', 'system'),
  'journal.edit': entry('Dəyiş', 'Edit', 'nav'),
  'journal.delete': entry('Sil', 'Delete', 'nav'),
  'journal.delete.title': entry('Bu qeyd silinsin?', 'Delete this entry?', 'system'),
  'journal.delete.body': entry('Bu geri qaytarıla bilməz.', 'This cannot be undone.', 'system'),
  'journal.delete.confirm': entry('Qeydi sil', 'Delete the entry', 'nav'),
  'journal.error': entry('Qeydlər yüklənmədi', "The entries didn't load", 'system'),
} as const;

registerDictionary(journal);
