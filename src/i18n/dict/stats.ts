import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const stats = {
  'stats.lead': entry(
    'Gedişatını rəqəmlərlə gör. Hər rəqəmin yanındakı sual işarəsi onun necə hesablandığını izah edir.',
    'See your progress in numbers. The question mark next to each number explains how it is worked out.',
    'explanation',
  ),
  'stats.explain': entry('Bu necə hesablanır?', 'How is this worked out?', 'nav'),
  'stats.table.show': entry('Cədvəl kimi göstər', 'Show as a table', 'nav'),
  'stats.error': entry('Statistika yüklənmədi', "Your stats didn't load", 'system'),

  'stats.hero.words': entry('bildiyin söz', 'words you know', 'system'),
  'stats.hero.learning': entry('öyrəndiyin söz', 'words you are learning', 'system'),
  'stats.hero.meter': entry(
    'Bilinən sözlər: {count} / {goal}',
    'Known words: {count} of {goal}',
    'system',
  ),
  'stats.hero.fruits': entry('Tam nar sayı: {count}', 'Full pomegranates: {count}', 'system'),
  'stats.hero.explain': entry(
    'Hər söz üçün 0-dan 1-ə qədər bir göstərici hesablanır: indi yada salma ehtimalı, kartın davamlılığı və son beş cavabın düzgünlüyü. Göstərici 0,8 və yuxarıdırsa söz bilinən sayılır. Nar 100 sözlə dolur.',
    'Each word gets a score from 0 to 1 made of how likely you are to recall it now, how stable the card is and how your last five answers went. A score of 0.8 or more counts as known. The pomegranate fills with every 100 words.',
    'explanation',
  ),

  'stats.fact.level': entry('Səviyyə', 'Level', 'system'),
  'stats.fact.level.explain': entry(
    'Ən son açdığın bölmənin səviyyəsi. Bölmələr yol xəritəsində səviyyələrə bölünür.',
    'The level of the latest unit you opened. Units are grouped into levels on the map.',
    'explanation',
  ),
  'stats.fact.units': entry('Bölmələr', 'Units', 'system'),
  'stats.fact.units.value': entry('{done} / {total}', '{done} of {total}', 'system'),
  'stats.fact.units.explain': entry(
    'Bu səviyyədə tamamladığın bölmələrin sayı. Yoxlama ilə keçdiyin bölmə də sayılır.',
    'How many units of this level you finished. A unit passed with a test counts too.',
    'explanation',
  ),
  'stats.fact.learning': entry('Öyrənilməkdə olan sözlər', 'Words in progress', 'system'),
  'stats.fact.learning.explain': entry(
    'Artıq gördüyün, amma hələ yaxşı yadda qalmayan sözlər: göstəricisi 80 faizdən aşağıdır. Təkrarlar bunları möhkəmləndirir.',
    'Words you have met but that are not firm yet: their score is below 80 percent. Reviews make them firm.',
    'explanation',
  ),
  'stats.fact.chunks': entry('Bildiyin ifadələr', 'Phrases you know', 'system'),
  'stats.fact.chunks.explain': entry(
    'Sözlərlə eyni qayda ilə hesablanır, amma hazır ifadələr üçün.',
    'Worked out like words, but for ready-made phrases.',
    'explanation',
  ),
  'stats.fact.grammar': entry('Tanış qaydalar', 'Rules you have met', 'system'),
  'stats.fact.grammar.explain': entry(
    'Tamamladığın bölmələrdə öyrədilən qrammatika qaydalarının sayı.',
    'The number of grammar rules taught in the units you finished.',
    'explanation',
  ),
  'stats.fact.hours': entry('Öyrənmə saatları', 'Hours learned', 'system'),
  'stats.fact.hours.value': entry('{hours} saat', '{hours} h', 'system'),
  'stats.fact.hours.explain': entry(
    'Tətbiqdə keçirdiyin vaxt və qeyd etdiyin film, video vaxtının yarısı. Proqnoz bu saatlara əsaslanır.',
    'Time in the app plus half of the film and video time you logged. The forecast is based on these hours.',
    'explanation',
  ),
  'stats.fact.days': entry('Aktiv günlər', 'Active days', 'system'),
  'stats.fact.days.explain': entry(
    'Ən azı bir dəqiqə öyrəndiyin günlərin sayı.',
    'The number of days you learned for at least a minute.',
    'explanation',
  ),
  'stats.fact.xp': entry('Xal', 'XP', 'system'),
  'stats.fact.xp.next': entry(
    'Növbəti rütbəyə qədər: {left} xal',
    'To the next level: {left} XP',
    'system',
  ),
  'stats.fact.xp.explain': entry(
    'Dərs, təkrar, oyun və tapşırıqlardan qazandığın xal. Eyni işi dönə-dönə təkrarlamaq çox xal gətirmir, ona görə xal öyrəndiyini göstərir.',
    'XP earned from lessons, reviews, games and tasks. Repeating the same thing again and again gives little, so XP reflects real learning.',
    'explanation',
  ),
  'stats.fact.streak': entry('Ardıcıl günlər', 'Day streak', 'system'),
  'stats.fact.streak.best': entry('Ən uzunu: {longest}', 'Longest: {longest}', 'system'),
  'stats.fact.streak.explain': entry(
    'Gün sayılması üçün ən azı 10 dəqiqə öyrənmək lazımdır. Buraxdığın gün dondurma ilə qorunur.',
    'A day counts after at least 10 minutes of learning. A missed day is covered by a freeze.',
    'explanation',
  ),
  'rank.0': entry('Yolçu', 'Wayfarer', 'system'),
  'rank.1': entry('Kəşfiyyatçı', 'Scout', 'system'),
  'rank.2': entry('Səyyah', 'Traveller', 'system'),
  'rank.3': entry('Dünya vətəndaşı', 'Citizen of the world', 'system'),
  'rank.4': entry('Natiq', 'Orator', 'system'),
  'rank.5': entry('Ustad', 'Master', 'system'),
  'stats.rank': entry('Rütbə {level}: {rank}', 'Level {level}: {rank}', 'system'),

  'stats.skills.title': entry('Bacarıqlar', 'Skills', 'nav'),
  'stats.skills.lead': entry(
    'Hər bacarıq üçün son cavablarına əsaslanan 0-dan 100-ə qədər qiymət.',
    'A score from 0 to 100 for each skill, based on your recent answers.',
    'explanation',
  ),
  'stats.skills.explain': entry(
    'Qiymət son cavablarının düzgünlüyünə və nə qədər təzə olduğuna baxır, çətin səviyyələr daha çox çəkir. Danışıq özünü qiymətləndirmən əsasında hesablanır.',
    'The score looks at how right and how recent your answers are, and harder levels weigh more. Speaking comes from your own ratings.',
    'explanation',
  ),
  'stats.skills.empty': entry(
    'Bir neçə dərs bitirəndən sonra bacarıqların burada görünəcək.',
    'Your skills will show here after a few lessons.',
    'explanation',
  ),
  'stats.skills.label': entry('Bacarıqlar: {list}', 'Skills: {list}', 'system'),
  'stats.skill.vocabulary': entry('Söz ehtiyatı', 'Vocabulary', 'system'),
  'stats.skill.grammar': entry('Qrammatika', 'Grammar', 'system'),
  'stats.skill.listening': entry('Dinləmə', 'Listening', 'system'),
  'stats.skill.reading': entry('Oxu', 'Reading', 'system'),
  'stats.skill.speaking': entry('Danışıq', 'Speaking', 'system'),
  'stats.skill.writing': entry('Yazı', 'Writing', 'system'),
  'stats.skill.pronunciation': entry('Tələffüz', 'Pronunciation', 'system'),
  'stats.skill.pragmatics': entry('Ünsiyyət', 'Pragmatics', 'system'),

  'stats.activity.title': entry('Fəaliyyət', 'Activity', 'nav'),
  'stats.activity.summary': entry(
    'Son 12 ayda {days} aktiv gün',
    '{days} active days in the last 12 months',
    'system',
  ),
  'stats.activity.explain': entry(
    'Hər kvadrat bir gündür, rəngi o gün neçə dəqiqə öyrəndiyini göstərir. Həftələr bazar ertəsindən başlayır.',
    'Each square is a day and its shade shows the minutes you learned that day. Weeks start on Monday.',
    'explanation',
  ),
  'stats.activity.cell': entry('{date}: {minutes} dəqiqə', '{date}: {minutes} min', 'system'),
  'stats.activity.earlier': entry(
    'Əvvəlki aylar üçün sola sürüşdür',
    'Swipe left for earlier months',
    'system',
  ),
  'stats.activity.less': entry('Az', 'Less', 'system'),
  'stats.activity.more': entry('Çox', 'More', 'system'),
  'stats.activity.month': entry('Ay', 'Month', 'system'),
  'stats.activity.minutes': entry('Dəqiqə', 'Minutes', 'system'),

  'stats.strands.title': entry('Həftəlik dəqiqələr', 'Minutes per week', 'nav'),
  'stats.strands.explain': entry(
    'Son səkkiz həftədə dörd işə neçə dəqiqə ayırdığın: dinləmə və oxu, danışıq və yazı, söz və qrammatika, axıcılıq. Yaxşı həftədə dördü də olur.',
    'Minutes you gave to four kinds of work over the last eight weeks: listening and reading, speaking and writing, words and grammar, fluency. A good week has all four.',
    'explanation',
  ),
  'stats.strands.week': entry('{date} həftəsi', 'Week of {date}', 'system'),
  'stats.strands.total': entry('Cəmi', 'Total', 'system'),
  'stats.strand.input': entry('Dinləmə və oxu', 'Listening and reading', 'system'),
  'stats.strand.output': entry('Danışıq və yazı', 'Speaking and writing', 'system'),
  'stats.strand.language': entry('Söz və qrammatika', 'Words and grammar', 'system'),
  'stats.strand.fluency': entry('Axıcılıq', 'Fluency', 'system'),

  'stats.retention.title': entry('Yadda qalma', 'Retention', 'nav'),
  'stats.retention.value': entry('{percent} faiz', '{percent} percent', 'system'),
  'stats.retention.target': entry('Hədəf: 90 faiz', 'Target: 90 percent', 'system'),
  'stats.retention.sample': entry('{count} təkrar əsasında', 'Based on {count} reviews', 'system'),
  'stats.retention.none': entry(
    'Hələ hesablamaq üçün kifayət qədər təkrar yoxdur. Bir neçə gün təkrar et.',
    'There are not enough reviews to work this out yet. Review for a few days.',
    'explanation',
  ),
  'stats.retention.explain': entry(
    'Son 30 gündə artıq öyrəndiyin kartları təkrar edəndə düzgün yada saldığın hissə. Hədəf 90 faizdir. Daha aşağıdırsa, təkrarları gecikdirmə. Daha yuxarıdırsa, yeni söz üçün yer var.',
    'The share of already learned cards you recalled right in the last 30 days. The target is 90 percent. Lower means do not let reviews wait. Higher means there is room for new words.',
    'explanation',
  ),

  'stats.forecast.title': entry('Təkrar proqnozu', 'Review forecast', 'nav'),
  'stats.forecast.lead': entry(
    'Növbəti 14 gündə hər gün gözləyən kartlar.',
    'Cards waiting each day over the next 14 days.',
    'explanation',
  ),
  'stats.forecast.explain': entry(
    'Hər kartın növbəti təkrar vaxtına baxılır. Bu günün sütununa gecikmiş kartlar da daxildir.',
    'It looks at when each card is due next. Today includes cards that are already late.',
    'explanation',
  ),
  'stats.forecast.cell': entry('{date}: {count} kart', '{date}: {count} cards', 'system'),
  'stats.forecast.day': entry('Gün', 'Day', 'system'),
  'stats.forecast.cards': entry('Kart', 'Cards', 'system'),

  'stats.pace.title': entry('Səviyyə proqnozu', 'Level forecast', 'nav'),
  'stats.pace.date': entry('{level} təxminən: {month}', '{level} around {month}', 'system'),
  'stats.pace.now': entry(
    '{level} üçün saatlar tamamdır',
    'The hours for {level} are done',
    'system',
  ),
  'stats.pace.none': entry(
    'Proqnoz üçün bir neçə gün öyrən.',
    'Learn for a few days to get a forecast.',
    'explanation',
  ),
  'stats.pace.slow': entry(
    'Bu tempdə tarix çox uzaqdır. Gündə bir az çox öyrənsən, proqnoz yaxınlaşar.',
    'At this pace the date is far away. Learn a little more each day and the forecast gets closer.',
    'explanation',
  ),
  'stats.pace.last': entry('Bu, ən son səviyyədir', 'This is the last level', 'system'),
  'stats.pace.left': entry('Qalan: təxminən {hours} saat', 'Left: about {hours} hours', 'system'),
  'stats.pace.perDay': entry(
    'Orta temp: gündə {minutes} dəqiqə',
    'Average pace: {minutes} min a day',
    'system',
  ),
  'stats.pace.explain': entry(
    'Qalan saatlar son 28 gündəki orta tempinə bölünür. Film və video qeydlərin yarım hesabla sayılır, ona görə çox izləsən tarix irəli çəkilir. Bu təxmindir, vəd deyil.',
    'The hours left are divided by your average pace over the last 28 days. Film and video logs count as half, so watching more moves the date earlier. It is an estimate, not a promise.',
    'explanation',
  ),

  'stats.goals.title': entry('Bacardıqlarım', 'What I can do', 'nav'),
  'stats.goals.lead': entry(
    'Hər səviyyənin sonunda nələri edə biləcəyini işarələ. Yoxlamadan keçəndə səviyyənin hamısı özü işarələnir.',
    'Tick what you can do at the end of each level. When you pass the checkpoint the whole level ticks itself.',
    'explanation',
  ),
  'stats.goals.explain': entry(
    'Səviyyə məqsədlərini özün işarələyirsən. Bölmə məqsədləri isə o bölməni tamamlayanda avtomatik işarələnir.',
    'You tick the level goals yourself. Unit goals tick on their own when you finish the unit.',
    'explanation',
  ),
  'stats.goals.units': entry('Bölmələrin məqsədləri', 'Unit goals', 'nav'),
  'stats.goals.stamped': entry('Yoxlamadan keçilib', 'Checkpoint passed', 'system'),
  'stats.goals.level': entry('{level} səviyyəsi', 'Level {level}', 'system'),
} as const;

registerDictionary(stats);
