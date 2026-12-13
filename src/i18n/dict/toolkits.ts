import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const toolkits = {
  'tools.lead': entry(
    'Real həyat vəziyyətləri üçün hazır ifadələr. Dinlə, məşq et və kartlarına əlavə et.',
    'Ready-made phrases for real situations. Listen, practise and add them to your cards.',
    'explanation',
  ),
  'tools.switcher': entry('Alət dəstləri', 'Toolkits', 'nav'),
  'tools.sections': entry('Bölmələr', 'Sections', 'nav'),
  'tools.section': entry('Bölmə', 'Section', 'system'),
  'tools.phrases': entry('{count} ifadə', '{count} phrases', 'system'),
  'tools.practice': entry('Bu bölməni məşq et', 'Practise this section', 'nav'),
  'tools.addAll': entry('Hamısını kartlara əlavə et', 'Add all to my cards', 'nav'),
  'tools.addOne': entry('Kartlara əlavə et', 'Add to my cards', 'nav'),
  'tools.inCards': entry('Kartlardadır', 'In your cards', 'system'),
  'tools.added': entry(
    '{count} ifadə kartlara əlavə olundu',
    '{count} phrases added to your cards',
    'system',
  ),
  'tools.nothingNew': entry(
    'Bu ifadələr artıq kartlarındadır',
    'These phrases are already in your cards',
    'system',
  ),
  'tools.register.formal': entry('Rəsmi', 'Formal', 'system'),
  'tools.register.informal': entry('Danışıq dili', 'Informal', 'system'),
  'tools.note': entry('Qeyd', 'Note', 'system'),
  'tools.units': entry('Əlaqəli bölmələr', 'Related units', 'nav'),
  'tools.empty': entry(
    'Alət dəstləri hələ yüklənməyib.',
    'The toolkits are not loaded yet.',
    'system',
  ),
  'tools.error': entry('Alətlər yüklənmədi', "The toolkits didn't load", 'system'),
  'tools.notFound': entry('Bu alət dəsti tapılmadı', 'Toolkit not found', 'system'),
  'tools.practice.back': entry('Alətlərə qayıt', 'Back to the toolkit', 'nav'),
  'tools.practice.empty': entry(
    'Bu bölmə üçün məşq tapılmadı',
    'No practice found for this section',
    'system',
  ),
  'tools.practice.emptyBody': entry(
    'Bölməyə qayıdıb başqa bölmə seç.',
    'Go back and pick another section.',
    'explanation',
  ),
  'tools.practice.title': entry('{section}: məşq', '{section}: practice', 'system'),
} as const;

registerDictionary(toolkits);
