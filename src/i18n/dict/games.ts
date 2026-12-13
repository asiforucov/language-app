import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const games = {
  'games.lead': entry(
    'Qısa raundlarla öyrəndiklərini sürətləndir. Hamısı açıqdır, istədiyini seç. Əlavə etdiyin sözlər əvvəlcə gəlir, çatışmayanı hazır söz bankı tamamlayır.',
    'Speed up what you have learned with short rounds. Games only use words and phrases you already know.',
    'explanation',
  ),
  'games.play': entry('Oyna', 'Play', 'nav'),
  'games.best': entry('Ən yaxşı nəticə: {score}', 'Best score: {score}', 'system'),
  'games.notReady': entry(
    'Bu oyun üçün hələ kifayət qədər söz yoxdur. Dərslərə davam et.',
    'There are not enough words for this game yet. Keep going with the lessons.',
    'explanation',
  ),
  'games.others': entry('Digər oyunlar', 'More games', 'nav'),
  'games.closed': entry('Hələ bağlı oyunlar', 'Games that are not open yet', 'nav'),
  'games.someLocked': entry(
    'Bu oyunlar üçün hələ kifayət qədər söz yoxdur. Dərslərə davam etdikcə açılacaq.',
    'There are not enough words for these games yet. They open as you go on with the lessons.',
    'explanation',
  ),
  'games.notReady.title': entry('Bu oyun hələ bağlıdır', 'This game is not open yet', 'system'),
  'games.continue': entry('Dərsə davam et', 'Go on with the lessons', 'nav'),
  'games.error': entry('Oyun yüklənmədi', "The game didn't load", 'system'),
  'games.back': entry('Oyunlara qayıt', 'Back to the games', 'nav'),

  'games.speed.title': entry('Sürət raundu', 'Speed round', 'nav'),
  'games.speed.body': entry(
    'Mümkün qədər çox sualı cavabla. Ardıcıl düzgün cavablar xalı artırır.',
    'Answer as many questions as you can. Streaks of right answers raise your score.',
    'explanation',
  ),
  'games.train.title': entry('Cümlə qatarı', 'Sentence train', 'nav'),
  'games.train.body': entry(
    'Hər söz bir vaqondur. Vaxt bitməmiş sözləri düzgün sıraya düz.',
    'Every word is a carriage. Put the words in order before time runs out.',
    'explanation',
  ),
  'games.falling.title': entry('Düşən sözlər', 'Falling words', 'nav'),
  'games.falling.body': entry(
    'Söz yerə düşməmiş ingiliscəsini yaz. Üç söz yerə düşsə, oyun bitir.',
    'Type the English word before it lands. The game ends when three words land.',
    'explanation',
  ),
  'games.hunt.title': entry('Qulaq ovu', 'Ear hunt', 'nav'),
  'games.hunt.body': entry(
    'Sözü dinlə və düzgün variantı tez seç.',
    'Listen to the word and pick the right option fast.',
    'explanation',
  ),
  'games.trap.title': entry('Tələ sözlər', 'Trap words', 'nav'),
  'games.trap.body': entry(
    'Azərbaycan dilindəki sözə oxşayan, amma başqa mənası olan sözün düzgün mənasını seç.',
    'Choose the real meaning of words that look like Azerbaijani words but mean something else.',
    'explanation',
  ),
  'games.duel.title': entry('Minimal cüt duelu', 'Minimal pair duel', 'nav'),
  'games.duel.body': entry(
    'Bir səslə fərqlənən iki sözdən hansını eşitdin? Tez qərar ver.',
    'Which of two words that differ by one sound did you hear? Decide fast.',
    'explanation',
  ),
  'games.article.title': entry('Artikl ustası', 'Article master', 'nav'),
  'games.article.body': entry(
    'Boşluğa a, an və ya the seç. Cümlələr öyrəndiyin nümunələrdən götürülür.',
    'Pick a, an or the for the gap. Sentences come from the examples you have learned.',
    'explanation',
  ),
  'games.lego.title': entry('Söz Lego', 'Word Lego', 'nav'),
  'games.lego.body': entry(
    'İki hissədən bir söz düzəlir: «foot» və «ball» birlikdə «football» olur.',
    'Two parts make one word: «foot» and «ball» together make «football».',
    'explanation',
  ),

  'games.rules': entry('Necə oynanır', 'How it works', 'instruction'),
  'games.rules.time': entry(
    'Sənin {seconds} saniyən var.',
    'You have {seconds} seconds.',
    'explanation',
  ),
  'games.rules.streak': entry(
    'Hər 3 ardıcıl düzgün cavabdan sonra çarpan artır. Yanlış cavab ardıcıllığı sıfırlayır.',
    'The multiplier grows after every 3 right answers in a row. A wrong answer resets the streak.',
    'explanation',
  ),
  'games.rules.keys': entry(
    'Cavabı 1, 2, 3 və 4 düymələri ilə də seçə bilərsən.',
    'You can also choose an answer with the 1, 2, 3 and 4 keys.',
    'explanation',
  ),
  'games.rules.sound': entry(
    'Səsi aç: bu oyunda sözləri dinləyəcəksən.',
    'Turn the sound on: in this game you listen to the words.',
    'explanation',
  ),
  'games.rules.fall': entry(
    'Sözü düzgün yazan kimi növbəti söz gəlir. Böyük-kiçik hərf fərq etmir.',
    'The next word comes as soon as you type the word right. Capital letters do not matter.',
    'explanation',
  ),
  'games.start': entry('Başla', 'Start', 'nav'),
  'games.pause': entry('Fasilə', 'Pause', 'nav'),
  'games.resume': entry('Davam et', 'Continue', 'nav'),
  'games.paused': entry('Oyun dayandırıldı', 'The game is paused', 'instruction'),
  'games.hud.time': entry('{seconds} saniyə', '{seconds} seconds', 'system'),
  'games.hud.score': entry('Xal: {score}', 'Score: {score}', 'system'),
  'games.hud.streak': entry('Ardıcıl: {streak}', 'Streak: {streak}', 'system'),
  'games.hud.multiplier': entry('Çarpan: x{value}', 'Multiplier: x{value}', 'system'),
  'games.hud.lives': entry('Qalan can: {count}', 'Lives left: {count}', 'system'),
  'games.live.right': entry('Düzgün', 'Right', 'system'),
  'games.live.wrong': entry(
    'Yanlış. Düzgün cavab: {answer}',
    'Wrong. The right answer: {answer}',
    'system',
  ),
  'games.train.right': entry('Düzgün cümlə', 'The right sentence', 'system'),
  'games.falling.label': entry('Sözü ingiliscə yaz', 'Type the word in English', 'instruction'),
  'games.falling.landed': entry('Düzgün söz: {word}', 'The word was: {word}', 'system'),

  'games.over.title': entry('Raund bitdi', 'Round over', 'instruction'),
  'games.over.record': entry('Yeni rekord', 'New record', 'instruction'),
  'games.over.score': entry('xal', 'points', 'system'),
  'games.over.stat.right': entry('Düzgün cavab', 'Right answers', 'system'),
  'games.over.stat.streak': entry('Ən uzun ardıcıllıq', 'Longest streak', 'system'),
  'games.over.stat.accuracy': entry('Dəqiqlik', 'Accuracy', 'system'),
  'games.over.showAll': entry('Hamısını göstər ({count})', 'Show all ({count})', 'nav'),
  'games.over.xp': entry('{xp} XP qazandın', 'You earned {xp} XP', 'system'),
  'games.over.noXp': entry(
    'Bu oyun bu gün çox oynanıb, ona görə XP verilmir. İstəsən yenə oynaya bilərsən.',
    'You played this game a lot today, so it gives no XP. You can still play again.',
    'explanation',
  ),
  'games.over.missed': entry('Qaçırdığın suallar', 'Questions you missed', 'instruction'),
  'games.over.none': entry(
    'Heç sual cavablamadın. Bir də yoxla.',
    'You did not answer anything. Try again.',
    'explanation',
  ),
  'games.over.again': entry('Yenə oyna', 'Play again', 'nav'),
} as const;

registerDictionary(games);
