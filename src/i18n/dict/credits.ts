import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const credits = {
  'credits.lead': entry(
    'Bu tətbiq açıq mənbələrdən istifadə edir. Hər birinin müəllifi və lisenziyası burada yazılıb.',
    'This app uses open sources. The author and licence of each one are listed here.',
    'explanation',
  ),
  'credits.authored.title': entry('Orijinal məzmun', 'Original content', 'system'),
  'credits.authored.body': entry(
    'Mənalar, nümunələr, hekayələr, dialoqlar, izahlar və məşqlər bu layihə üçün yazılıb.',
    'Meanings, examples, stories, dialogues, explanations and exercises were written for this project.',
    'explanation',
  ),
  'credits.sources.title': entry('Söz siyahıları və verilənlər', 'Word lists and data', 'system'),
  'credits.sources.empty': entry(
    'Hələlik kənar verilənlər bazasından məzmun götürülməyib.',
    'No outside data has been used so far.',
    'system',
  ),
  'credits.shareAlike': entry(
    'CC BY-SA siyahılarından çıxarılan söz siyahıları eyni lisenziya, CC BY-SA 4.0, ilə paylaşılır.',
    'Word lists derived from the CC BY-SA lists are shared under the same licence, CC BY-SA 4.0.',
    'explanation',
  ),
  'credits.assets.title': entry(
    'Səslər, şəkillər və şriftlər',
    'Voices, pictures and fonts',
    'system',
  ),
  'credits.external.title': entry('Xarici resurslar', 'External resources', 'system'),
  'credits.external.body': entry(
    'YouTube kanalları, filmlər, mahnılar, oyunlar və saytlar öz sahiblərinə məxsusdur. Biz yalnız keçid veririk, heç nəyi kopyalamırıq.',
    'YouTube channels, films, songs, games and sites belong to their owners. We only link to them and copy nothing.',
    'explanation',
  ),
  'credits.libraries.title': entry('Kitabxanalar', 'Libraries', 'system'),
  'credits.libraries.lead': entry(
    'Tətbiqin içində işləyən proqram kitabxanaları.',
    'The software libraries that run inside the app.',
    'explanation',
  ),
  'credits.licence': entry('Lisenziya', 'Licence', 'system'),
  'credits.col.library': entry('Kitabxana', 'Library', 'system'),
  'credits.col.version': entry('Versiya', 'Version', 'system'),
  'credits.col.licence': entry('Lisenziya', 'Licence', 'system'),
  'credits.newTab': entry('yeni pəncərədə açılır', 'opens in a new window', 'system'),
  'credits.error': entry('Mənbələr yüklənmədi', "The credits didn't load", 'system'),
} as const;

registerDictionary(credits);
