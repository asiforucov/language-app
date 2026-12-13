import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const verbs = {
  'verbs.title': entry('Qaydasız feillər', 'Irregular verbs', 'nav'),
  'verbs.lead': entry(
    'Formaları oxşar səslənən feillər bir qrupda toplanıb. Qrupla öyrənmək yadda saxlamağı asanlaşdırır.',
    'Verbs whose forms sound alike sit in one group. Learning by group makes them easier to remember.',
    'explanation',
  ),
  'verbs.legend': entry(
    'V1: əsas forma. V2: keçmiş zaman. V3: «have» ilə işlənən forma.',
    'V1: base form. V2: past simple. V3: the form used after "have".',
    'explanation',
  ),
  'verbs.search': entry('Feil axtar', 'Find a verb', 'system'),
  'verbs.searchHint': entry(
    'İngiliscə forma və ya Azərbaycanca məna yaz.',
    'Type an English form or an Azerbaijani meaning.',
    'explanation',
  ),
  'verbs.level': entry('Səviyyə', 'Level', 'system'),
  'verbs.level.all': entry('Hamısı', 'All', 'system'),
  'verbs.count': entry('{count} feil', '{count} verbs', 'system'),
  'verbs.rows': entry('Siyahını göstər', 'Show the list', 'nav'),
  'verbs.practice': entry('Məşq et', 'Practise', 'nav'),
  'verbs.practiceGroup': entry('Qrupu məşq et', 'Practise this group', 'nav'),
  'verbs.addGroup': entry('Qrupu kartlara əlavə et', 'Add this group to my cards', 'nav'),
  'verbs.addOne': entry('Kartlara əlavə et', 'Add to my cards', 'nav'),
  'verbs.inCards': entry('Kartlardadır', 'In your cards', 'system'),
  'verbs.added': entry(
    '{count} feil kartlara əlavə olundu',
    '{count} verbs added to your cards',
    'system',
  ),
  'verbs.nothingNew': entry(
    'Bu feillər artıq kartlarındadır',
    'These verbs are already in your cards',
    'system',
  ),
  'verbs.listenForms': entry('Üç formanı dinlə: {verb}', 'Hear the three forms: {verb}', 'system'),
  'verbs.listenExample': entry('Nümunəni dinlə: {verb}', 'Hear the example: {verb}', 'system'),
  'verbs.groups': entry('Qruplar', 'Groups', 'nav'),
  'verbs.group.same': entry('Üç forma eynidir', 'All three forms are the same', 'system'),
  'verbs.group.oneOffs': entry('Qrupsuz feillər', 'Verbs on their own', 'system'),
  'verbs.none': entry('Heç nə tapılmadı', 'Nothing found', 'system'),
  'verbs.noneBody': entry(
    'Başqa söz yaz və ya səviyyə filtrini dəyiş.',
    'Try another word or change the level filter.',
    'explanation',
  ),
  'verbs.empty': entry('Feillər hələ yüklənməyib.', 'The verbs are not loaded yet.', 'system'),
  'verbs.error': entry('Feillər yüklənmədi', "The verbs didn't load", 'system'),
  'verbs.practice.back': entry('Feillərə qayıt', 'Back to the verbs', 'nav'),
  'verbs.practice.title': entry('Qaydasız feillər: məşq', 'Irregular verbs: practice', 'system'),
  'verbs.practice.empty': entry('Məşq üçün feil tapılmadı', 'No verbs to practise', 'system'),
  'verbs.practice.emptyBody': entry(
    'Feillərə qayıdıb başqa qrup seç.',
    'Go back and pick another group.',
    'explanation',
  ),
} as const;

registerDictionary(verbs);
