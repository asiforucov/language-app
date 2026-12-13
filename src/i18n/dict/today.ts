import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const today = {
  'today.pill.due': entry('{count} kart', '{count} cards', 'system'),
  'today.pill.minutes': entry('{done} / {goal} dəq', '{done} / {goal} min', 'system'),
  'today.next': entry('Növbəti addım', 'Next step', 'nav'),
  'today.plan': entry('Günün planı', "Today's plan", 'nav'),
  'today.free': entry('Özün seç', 'Choose for yourself', 'nav'),
  'today.freeHint': entry(
    'Plan təklifdir. İstədiyin yerdən başla.',
    'The plan is a suggestion. Start anywhere you like.',
    'explanation',
  ),
  'today.mission': entry('Günün missiyası', "Today's mission", 'nav'),
  'today.estimate': entry('Təxminən {minutes} dəq', 'About {minutes} min', 'system'),
  'today.learned': entry('Bu gün {minutes} dəq öyrəndin', 'You learned {minutes} min today', 'nav'),
  'today.moreLessons': entry('+{count} dərs', '+{count} more', 'system'),
  'today.goalMet': entry(
    'Hədəfi tamamladın. İstəsən davam et, limit yoxdur.',
    'You reached your target. Keep going if you like, there is no limit.',
    'explanation',
  ),
  'today.short': entry('Qısa gün', 'Short day', 'nav'),
  'today.shortHelp': entry(
    'Cəmi 10-15 dəqiqəlik missiya qur',
    'Build a mission of just 10-15 minutes',
    'system',
  ),
  'today.error.title': entry('Plan yüklənmədi', "Today's plan didn't load", 'system'),
  'today.error.body': entry(
    'Plan oxunmadı. Səhifəni yenilə və yenidən cəhd et.',
    'The plan could not be read. Refresh the page and try again.',
    'system',
  ),
  'today.empty.title': entry(
    'Hələlik yeni dərs yoxdur',
    'There are no new lessons for now',
    'instruction',
  ),
  'today.empty.body': entry(
    'Yeni bölmələr tezliklə əlavə olunacaq. Bu vaxt öyrəndiklərini təkrar edə bilərsən.',
    'New units are coming soon. Meanwhile you can review what you learned.',
    'explanation',
  ),

  'today.block.warmup': entry('İsinmə', 'Warm-up', 'nav'),
  'today.block.review': entry('Təkrar', 'Review', 'nav'),
  'today.block.lesson': entry('Yeni dərs', 'New lesson', 'nav'),
  'today.block.boss': entry('Boss', 'Boss', 'nav'),
  'today.block.input': entry('Dinləmə və oxu', 'Listening and reading', 'nav'),
  'today.block.output': entry('Danışıq və yazı', 'Speaking and writing', 'nav'),
  'today.block.game': entry('Oyun', 'Game', 'nav'),
  'today.block.fixit': entry('Səhvləri düzəlt', 'Fix mistakes', 'nav'),
  'today.block.checkpoint': entry('Səviyyə yoxlaması', 'Level check', 'nav'),
  'today.block.reflection': entry('Həftənin yekunu', 'Weekly reflection', 'nav'),

  'today.why.warmup': entry(
    'Asan kartlarla başla, beynin isinsin.',
    'Start with easy cards to get your brain going.',
    'explanation',
  ),
  'today.why.review': entry(
    'Unutmağa başlayan sözləri möhkəmləndir.',
    'Strengthen the words you are starting to forget.',
    'explanation',
  ),
  'today.why.lesson': entry(
    'Yeni söz, ifadə və qaydalar öyrən.',
    'Learn new words, phrases and rules.',
    'explanation',
  ),
  'today.why.boss': entry(
    'Bölməni bitirmək üçün biliyini yoxla.',
    'Check what you know to finish the unit.',
    'explanation',
  ),
  'today.why.input': entry(
    'Hekayə və dialoqlarla qulağını öyrət.',
    'Train your ear with stories and dialogues.',
    'explanation',
  ),
  'today.why.output': entry(
    'Öyrəndiklərini danışaraq və yazaraq işlət.',
    'Use what you learned by speaking and writing.',
    'explanation',
  ),
  'today.why.game': entry(
    'Bildiyin sözlərlə sürətli oyun.',
    'A fast game with words you know.',
    'explanation',
  ),
  'today.why.fixit': entry(
    'Ən çox etdiyin səhvi düzəlt.',
    'Fix the mistake you make most.',
    'explanation',
  ),
  'today.why.checkpoint': entry(
    'Bitirdiyin səviyyə üçün ümumi yoxlama.',
    'A general check for the level you finished.',
    'explanation',
  ),
  'today.why.reflection': entry(
    'Həftəni bir dəqiqəyə yekunlaşdır.',
    'Sum up the week in one minute.',
    'explanation',
  ),

  'today.reason.first-day': entry(
    'İlk gün: yeni dərslərlə başlayırıq.',
    'First day: we start with new lessons.',
    'explanation',
  ),
  'today.reason.catch-up': entry(
    'Bir az ara olub, eybi yoxdur. Əvvəlcə unutma riski yüksək olan kartlar gəlir.',
    'There was a gap, and that is fine. The cards most at risk of being forgotten come first.',
    'explanation',
  ),
  'today.reason.evening': entry(
    'Axşamdır: planda təkrar çoxdur. İstəsən yeni dərsə də keç.',
    'It is evening: the plan has more review. Move on to a new lesson if you like.',
    'explanation',
  ),
  'today.reason.short': entry(
    'Qısa gün: təkrar və bir dərs kifayətdir.',
    'Short day: review and one lesson are enough.',
    'explanation',
  ),

  'today.reason.weekly': entry(
    'Yüngül gün: yeni dərs yoxdur, təkrar azdır, oxumağa və dinləməyə daha çox vaxt var.',
    'Light day: no new lesson, less review and more time to read and listen.',
    'explanation',
  ),

  'today.side.title': entry('Əlavə təkliflər', 'More ideas', 'nav'),
  'today.side.story': entry('Hekayəni davam et', 'Continue the story', 'nav'),
  'today.side.episode': entry('Epizod {number}', 'Episode {number}', 'system'),
  'today.side.media': entry('Media təklifi', 'Media pick', 'nav'),
  'today.side.real': entry('Real ingilis dili', 'Real English', 'nav'),

  'today.real.song': entry(
    'Sevdiyin bir mahnını dinlə. Bildiyin üç sözü tap.',
    'Listen to a song you like. Find three words you know.',
    'explanation',
  ),
  'today.real.objects': entry(
    'Ətrafındakı beş əşyanın adını ingiliscə de.',
    'Say the English names of five things around you.',
    'explanation',
  ),
  'today.real.video': entry(
    'İngiliscə qısa bir video izlə. Altyazını aç.',
    'Watch a short video in English. Turn the subtitles on.',
    'explanation',
  ),
  'today.real.sixMinute': entry(
    'BBC 6 Minute English-in bir epizodunu dinlə.',
    'Listen to one episode of BBC 6 Minute English.',
    'explanation',
  ),
  'today.real.series': entry(
    'Sevdiyin serialdan bir səhnəni ingilis altyazısı ilə izlə.',
    'Watch one scene of a series you like with English subtitles.',
    'explanation',
  ),
  'today.real.headline': entry(
    'Bir ingiliscə xəbər başlığı oxu və mənasını öz sözlərinlə de.',
    'Read one English news headline and say what it means in your own words.',
    'explanation',
  ),
  'today.real.podcast': entry(
    'Bir ingiliscə podkast epizodu dinlə, sonra əsas fikri iki cümlə ilə yaz.',
    'Listen to an English podcast episode, then write the main idea in two sentences.',
    'explanation',
  ),
  'today.real.film': entry(
    'Altyazısız bir film səhnəsi izlə, sonra eşitdiklərini öz sözlərinlə danış.',
    'Watch a film scene without subtitles, then tell what you heard in your own words.',
    'explanation',
  ),
  'today.real.article': entry(
    'Maraqlandığın mövzuda bir ingiliscə məqalə oxu, üç yeni ifadə seç.',
    'Read an English article on a topic you like and pick three new phrases.',
    'explanation',
  ),

  'today.streak.title': entry('Seriya', 'Streak', 'nav'),
  'today.streak.days': entry('{days} gün', '{days} days', 'nav'),
  'today.streak.none': entry(
    'Bu gün başla, seriya yaransın.',
    'Start today and a streak begins.',
    'explanation',
  ),
  'today.streak.waiting': entry(
    'Bu gün 10 dəqiqə kifayətdir, seriya davam edəcək.',
    '10 minutes today keeps the streak going.',
    'explanation',
  ),
  'today.streak.active': entry(
    'Bu gün seriyaya əlavə olundu.',
    'Today is added to your streak.',
    'explanation',
  ),
  'today.streak.broken': entry(
    'Seriya kəsilib. Eybi yoxdur, bu gündən yenisini başlaya bilərsən.',
    'The streak ended. No problem, you can start a new one today.',
    'explanation',
  ),
  'today.streak.protection': entry(
    'Seriya qoruması: {count}',
    'Streak protections: {count}',
    'system',
  ),

  'today.due.count': entry(
    'Təkrar üçün {count} kart hazırdır',
    '{count} cards ready for review',
    'nav',
  ),
  'today.due.start': entry('Təkrara başla', 'Start review', 'nav'),

  'today.more.title': entry('Davam etmək istəyirsən?', 'Want to keep going?', 'instruction'),
  'today.more.body': entry(
    'Limit yoxdur. İstədiyin qədər öyrən.',
    'There is no limit. Learn as much as you like.',
    'explanation',
  ),
} as const;

registerDictionary(today);
