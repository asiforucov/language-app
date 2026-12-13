import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const extras = {
  'extras.title': entry('Günün əlavələri', "Today's extras", 'nav'),
  'extras.lead': entry(
    'Hər gün yeni bir söz, ifadə, frazal feil və fakt.',
    'A new word, phrase, phrasal verb and fact every day.',
    'explanation',
  ),
  'extras.word': entry('Günün sözü', 'Word of the day', 'nav'),
  'extras.phrase': entry('Günün ifadəsi', 'Phrase of the day', 'nav'),
  'extras.phrasal': entry('Günün frazal feili', 'Phrasal verb of the day', 'nav'),
  'extras.fact': entry('Maraqlı fakt', 'Did you know', 'nav'),
  'extras.kind.english': entry('İngilis dili', 'The English language', 'system'),
  'extras.kind.usuk': entry('ABŞ və Britaniya', 'US and UK', 'system'),
  'extras.kind.music': entry('Musiqi', 'Music', 'system'),
  'extras.kind.tech': entry('Texnologiya', 'Technology', 'system'),
  'extras.kind.culture': entry('Mədəniyyət', 'Culture', 'system'),
  'extras.add': entry('Kartlara əlavə et', 'Add to my cards', 'nav'),
  'extras.inCards': entry('Kartlardadır', 'In your cards', 'system'),
  'extras.added': entry('Kartlara əlavə olundu', 'Added to your cards', 'system'),
  'extras.listen': entry('Dinlə: {text}', 'Listen: {text}', 'system'),
  'extras.error': entry('Əlavələr yüklənmədi', "The extras didn't load", 'system'),
} as const;

registerDictionary(extras);
