import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const offline = {
  'offline.install': entry('Ana ekrana quraşdır', 'Install the app', 'system'),
  'offline.install.hint': entry(
    'Tətbiq telefonda ayrıca proqram kimi açılır və oflayn işləyir.',
    'The app opens like a separate app on your phone and works offline.',
    'explanation',
  ),
  'offline.install.button': entry('Quraşdır', 'Install', 'nav'),
  'offline.install.done': entry('Tətbiq quraşdırılıb.', 'The app is installed.', 'system'),
  'offline.install.ios': entry(
    'iPhone və iPad-də: Safari-də «Paylaş» düyməsinə bas, sonra «Ana ekrana əlavə et» seç.',
    'On iPhone and iPad: in Safari tap Share, then Add to Home Screen.',
    'explanation',
  ),
  'offline.install.other': entry(
    'Brauzerin menyusunda «Quraşdır» və ya «Ana ekrana əlavə et» seçimini axtar.',
    'Look for Install or Add to Home Screen in the browser menu.',
    'explanation',
  ),
  'offline.update': entry('Yeniləmə', 'Update', 'system'),
  'offline.update.ready': entry('Yeni versiya hazırdır.', 'A new version is ready.', 'system'),
  'offline.update.none': entry(
    'Hazırda yeniləmə yoxdur.',
    'There is no update right now.',
    'system',
  ),
  'offline.update.button': entry('İndi yenilə', 'Update now', 'nav'),
  'offline.storage': entry('Yaddaş', 'Storage', 'system'),
  'offline.storage.used': entry(
    'Tətbiq {used} yer tutur. Brauzerin ayırdığı yer: {quota}.',
    'The app uses {used}. The browser allows {quota}.',
    'system',
  ),
  'offline.storage.unknown': entry(
    'Brauzer yaddaş haqqında məlumat vermir.',
    'The browser does not report storage.',
    'system',
  ),
  'offline.persist': entry('Yaddaşı qoru', 'Protect storage', 'system'),
  'offline.persist.hint': entry(
    'Yer azalanda brauzer məlumatlarını silməsin deyə icazə istəyirik.',
    'Asks the browser not to delete your data when space runs low.',
    'explanation',
  ),
  'offline.persist.button': entry('İcazə istə', 'Ask for it', 'nav'),
  'offline.persist.done': entry('Məlumatların qorunur.', 'Your data is protected.', 'system'),
  'offline.persist.denied': entry(
    'Brauzer bu dəfə icazə vermədi. Tətbiqi quraşdırıb və ya tez-tez işlədib yenidən cəhd et.',
    'The browser said no this time. Install the app or use it more, then try again.',
    'system',
  ),
  'offline.downloads': entry('Oflayn yükləmələr', 'Offline downloads', 'system'),
  'offline.downloads.hint': entry(
    'Səviyyəni yüklə və internet olmadan da dərs et.',
    'Download a level to study without internet.',
    'explanation',
  ),
  'offline.accents': entry('Yüklənəcək səslər', 'Voices to download', 'system'),
  'offline.accents.mine': entry('Seçdiyim aksent', 'My accent', 'system'),
  'offline.accents.both': entry('Hər iki aksent', 'Both accents', 'system'),
  'offline.plan.shared': entry('Ümumi məzmun', 'Shared content', 'system'),
  'offline.plan.shared.hint': entry(
    'Səviyyə testi, alətlər, resurslar və feillər.',
    'Placement test, toolkits, resources and verbs.',
    'explanation',
  ),
  'offline.plan.level': entry('Səviyyə {level}', 'Level {level}', 'system'),
  'offline.plan.level.hint': entry(
    'Bölmələr, qrammatika, hekayələr və səslər.',
    'Units, grammar, stories and audio.',
    'explanation',
  ),
  'offline.size': entry('Təxminən {size}', 'About {size}', 'system'),
  'offline.state.none': entry('Yüklənməyib', 'Not downloaded', 'system'),
  'offline.state.partial': entry('Qismən yüklənib', 'Partly downloaded', 'system'),
  'offline.state.full': entry('Yüklənib', 'Downloaded', 'system'),
  'offline.download': entry('Yüklə', 'Download', 'nav'),
  'offline.finish': entry('Tamamla', 'Finish', 'nav'),
  'offline.stop': entry('Dayandır', 'Stop', 'nav'),
  'offline.progress': entry('{done} / {total} fayl', '{done} of {total} files', 'system'),
  'offline.done': entry('Yükləmə tamamlandı', 'Download finished', 'system'),
  'offline.stopped': entry('Yükləmə dayandırıldı', 'Download stopped', 'system'),
  'offline.failed': entry(
    '{count} fayl yüklənmədi. Bir az sonra yenidən cəhd et.',
    '{count} files did not download. Try again in a moment.',
    'system',
  ),
  'offline.remove': entry('Yüklənmiş faylları sil', 'Remove downloaded files', 'system'),
  'offline.remove.hint': entry(
    'Səs və məzmun faylları silinir. Tətbiq internetlə yenə işləyir.',
    'Audio and content files are removed. The app still works online.',
    'explanation',
  ),
  'offline.remove.button': entry('Faylları sil', 'Remove files', 'nav'),
  'offline.remove.title': entry(
    'Yüklənmiş fayllar silinsin?',
    'Remove the downloaded files?',
    'system',
  ),
  'offline.remove.body': entry(
    'Oflayn işləmək üçün onları yenidən yükləməli olacaqsan.',
    'You will need to download them again to work offline.',
    'system',
  ),
  'offline.remove.done': entry('Yüklənmiş fayllar silindi', 'Downloaded files removed', 'system'),
  'offline.unsupported': entry(
    'Bu brauzer oflayn yükləməni dəstəkləmir.',
    'This browser does not support offline downloads.',
    'system',
  ),
  'offline.error': entry(
    'Yükləmə siyahısı hazırlanmadı',
    "The download list didn't load",
    'system',
  ),
} as const;

registerDictionary(offline);
