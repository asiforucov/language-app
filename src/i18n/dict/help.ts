import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const help = {
  'help.lead': entry(
    'Metod necə işləyir və ən çox verilən suallar.',
    'How the method works and the most common questions.',
    'explanation',
  ),
  'help.how.title': entry('Necə işləyir', 'How it works', 'system'),
  'help.how.mission.title': entry('Hər gün bir missiya', 'One mission a day', 'system'),
  'help.how.mission.body': entry(
    'Bu gün səhifəsi gündəlik planı hazırlayır: yeni dərs, təkrar, dinləmə və bir az yazı və ya danışıq.',
    'The Today page prepares your plan: a new lesson, review, listening and some writing or speaking.',
    'explanation',
  ),
  'help.how.lesson.title': entry(
    'Dərs doqquz kiçik addımdır',
    'A lesson is nine small steps',
    'system',
  ),
  'help.how.lesson.body': entry(
    'Söz, qrammatika, dinləmə, oxu və istifadə addımları növbələşir. Sonda öyrəndiklərini yoxlayırsan.',
    'Words, grammar, listening, reading and using the language take turns. At the end you check what you learned.',
    'explanation',
  ),
  'help.how.review.title': entry(
    'Təkrar unutmağın qarşısını alır',
    'Review stops forgetting',
    'system',
  ),
  'help.how.review.body': entry(
    'Hər söz unutmağa başlamazdan əvvəl qayıdır. Hər dəfə fasilə uzanır: bir gün, üç gün, bir həftə, bir ay.',
    'Each word comes back just before you would forget it. The gap grows each time: a day, three days, a week, a month.',
    'explanation',
  ),
  'help.how.skills.title': entry('Dörd bacarıq bir yerdə', 'Four skills together', 'system'),
  'help.how.skills.body': entry(
    'Dinləmə, oxu, yazı və danışıq balanslı çalışılır. Statistika səhifəsində hər birini görə bilərsən.',
    'Listening, reading, writing and speaking are practised in balance. See each one on the Stats page.',
    'explanation',
  ),
  'help.how.levels.title': entry(
    'Səviyyə yoxlaması və pasport',
    'Level checks and the passport',
    'system',
  ),
  'help.how.levels.body': entry(
    'Hər səviyyənin sonunda yoxlama var. Keçəndə pasportuna möhür və sertifikat əlavə olunur.',
    'Each level ends with a check. When you pass, a stamp and a certificate join your passport.',
    'explanation',
  ),
  'help.curve.label': entry(
    'Yaddaş əyrisi: unutma sürəti hər təkrardan sonra azalır.',
    'Memory curve: the speed of forgetting drops after each review.',
    'system',
  ),
  'help.curve.day': entry('Gün {day}', 'Day {day}', 'system'),
  'help.curve.review': entry('Təkrar', 'Review', 'system'),
  'help.curve.memory': entry('Yaddaş', 'Memory', 'system'),

  'help.faq.title': entry('Tez-tez verilən suallar', 'Frequently asked questions', 'system'),
  'help.faq.goal.q': entry(
    'Gündə nə qədər çalışmalıyam?',
    'How long should I study each day?',
    'system',
  ),
  'help.faq.goal.a': entry(
    'Hədəf gündə təxminən bir saatdır, amma bu limit deyil. Bir gün on dəqiqə, başqa gün üç saat çalışa bilərsən. Hədəfi Parametrlər bölməsində, Öyrənmə hissəsində dəyişə bilərsən.',
    'The target is about an hour a day, but it is not a limit. Study ten minutes one day and three hours another. Change the target in Settings, under Learning.',
    'explanation',
  ),
  'help.faq.miss.q': entry('Bir gün buraxsam nə olur?', 'What if I miss a day?', 'system'),
  'help.faq.miss.a': entry(
    'Heç nə itmir. Seriya səni cəzalandırmır: qayıdanda missiya yüngül başlayır və yığılan təkrarlar bir neçə günə bölünür.',
    'Nothing is lost. The streak never punishes you: when you come back the mission starts light and the backlog is spread over a few days.',
    'explanation',
  ),
  'help.faq.reviews.q': entry(
    'Təkrar kartları niyə çoxdur?',
    'Why are there so many review cards?',
    'system',
  ),
  'help.faq.reviews.a': entry(
    'Hər söz yaddan çıxmasın deyə artan fasilələrlə qayıdır. Çox gəlirsə, Parametrlərdə təkrar dəstini kiçilt. Dəst bitəndə növbətini istəyəndə başladırsan.',
    'Each word returns after growing gaps so it does not fade. If there are too many, make the review batch smaller in Settings. You start the next batch when you want.',
    'explanation',
  ),
  'help.faq.audio.q': entry(
    'Səs eşidilmir, nə edim?',
    'I cannot hear anything, what now?',
    'system',
  ),
  'help.faq.audio.a': entry(
    'Cihazın səsini və səssiz rejimi yoxla. Sonra Parametrlər bölməsində, Səs hissəsində «Səsi sına» düyməsinə bas. Hazır yazılar işləmirsə, səs mənbəyini «Cihazın səsi» et.',
    'Check the device volume and silent mode. Then press Test the voice in Settings, under Sound. If the built-in recordings fail, set the voice source to Device voice.',
    'explanation',
  ),
  'help.faq.data.q': entry('Məlumatlarım harada saxlanır?', 'Where is my data stored?', 'system'),
  'help.faq.data.a': entry(
    'Yalnız bu cihazda, brauzerin yaddaşında. Hesab və server yoxdur. Ona görə ara-sıra ehtiyat nüsxə yüklə.',
    'Only on this device, in the browser storage. There is no account or server. So download a backup now and then.',
    'explanation',
  ),
  'help.faq.move.q': entry(
    'Telefonu dəyişəndə irəliləyişi necə köçürüm?',
    'How do I move my progress to a new phone?',
    'system',
  ),
  'help.faq.move.a': entry(
    'Köhnə cihazda Parametrlər bölməsində, Məlumatlar hissəsində ehtiyat nüsxəni yüklə. Yeni cihazda eyni yerdə faylı seçib bərpa et.',
    'On the old device download a backup in Settings, under Data. On the new device pick the file in the same place and restore it.',
    'explanation',
  ),
  'help.faq.offline.q': entry(
    'İnternet olmadan işləyirmi?',
    'Does it work without internet?',
    'system',
  ),
  'help.faq.offline.a': entry(
    'Bəli. Əvvəlcə tətbiqi quraşdır, sonra Parametrlər bölməsində, Oflayn hissəsində lazım olan səviyyəni yüklə. YouTube kimi xarici keçidlər isə internet istəyir.',
    'Yes. Install the app first, then download the level you need in Settings, under Offline. External links like YouTube still need internet.',
    'explanation',
  ),
  'help.faq.mic.q': entry('Mikrofon niyə yoxdur?', 'Why is there no microphone?', 'system'),
  'help.faq.mic.a': entry(
    'Tətbiq mikrofondan istifadə etmir və heç bir səsi göndərmir. Danışıq tapşırıqlarında səsli nümunəni dinləyib təkrar edir və özünü qiymətləndirirsən.',
    'The app never uses a microphone and sends no voice anywhere. In speaking tasks you listen to a model, repeat it and rate yourself.',
    'explanation',
  ),
  'help.faq.numbers.q': entry(
    'XP, seriya və tapşırıqlar məni narahat edir.',
    'XP, streaks and quests stress me out.',
    'system',
  ),
  'help.faq.numbers.a': entry(
    'Parametrlər bölməsində, Görünüş hissəsində «Rəqəmləri gizlət» açarını işə sal. Öyrənmə eyni qalır.',
    'Turn on Hide the numbers in Settings, under Appearance. Learning stays the same.',
    'explanation',
  ),
  'help.faq.accent.q': entry(
    'Amerikan və Britaniya aksenti arasında nə fərq var?',
    'What is the difference between American and British?',
    'system',
  ),
  'help.faq.accent.a': entry(
    'Bəzi sözlərin tələffüzü və yazılışı fərqlənir, məsələn color və colour. Hər ikisini öyrənirsən. Dinləmə düymələrində US və UK var, əsas aksenti Parametrlərdə seç.',
    'Some words differ in sound and spelling, for example color and colour. You learn both. Listen buttons have US and UK, and you pick the main accent in Settings.',
    'explanation',
  ),
  'help.faq.mistakes.q': entry(
    'Səhv cavab verəndə nə olur?',
    'What happens when I get it wrong?',
    'system',
  ),
  'help.faq.mistakes.a': entry(
    'Səhv öyrənmənin bir hissəsidir. Tapşırıq bir az sonra başqa formada qayıdır. Təkrarlanan səhvlər Səhv dəftərində toplanır və onlar üçün qısa məşqlər var.',
    'A mistake is part of learning. The task returns a little later in another form. Repeated mistakes collect in the Mistakes notebook with short drills.',
    'explanation',
  ),
  'help.faq.language.q': entry(
    'Niyə bəzi yazılar ingiliscədir?',
    'Why are some labels in English?',
    'system',
  ),
  'help.faq.language.a': entry(
    'Səviyyən artdıqca interfeysdə ingiliscə də artır. İstəsən, Parametrlərdə interfeys dilini həmişə Azərbaycanca et.',
    'As your level grows, more English appears in the interface. If you like, set the interface language to Azerbaijani in Settings.',
    'explanation',
  ),
  'help.shortcuts.title': entry('Klaviatura qısayolları', 'Keyboard shortcuts', 'system'),
  'help.shortcuts.body': entry(
    'İstənilən yerdə «?» düyməsini bas və qısayolların siyahısını gör.',
    'Press ? anywhere to see the list of shortcuts.',
    'explanation',
  ),
  'help.shortcuts.open': entry('Qısayolları göstər', 'Show the shortcuts', 'nav'),
  'help.more.settings': entry('Parametrlər', 'Settings', 'nav'),
  'help.more.credits': entry('Mənbələr və lisenziyalar', 'Credits and licences', 'nav'),
} as const;

registerDictionary(help);
