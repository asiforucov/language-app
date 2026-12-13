import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const onboarding = {
  'onb.back': entry('Geri', 'Back', 'nav'),
  'onb.step': entry('Addım {current} / {total}', 'Step {current} of {total}', 'system'),
  'onb.saveFailed': entry(
    'Cavabların yadda saxlanmadı. Brauzerin yaddaş icazəsini yoxla.',
    "Your answers weren't saved. Check the browser's storage permission.",
    'system',
  ),

  'onb.welcome.title': entry('Xoş gəldin', 'Welcome', 'instruction'),
  'onb.welcome.lead': entry(
    'İngilis dilini sıfırdan C1 səviyyəsinə qədər öyrən. Gündə təxminən bir saat, darıxmadan.',
    'Learn English from zero to C1. About an hour a day, without boredom.',
    'explanation',
  ),
  'onb.welcome.day': entry('Bir gün belə keçir', 'A day goes like this', 'instruction'),
  'onb.welcome.review': entry(
    'Təkrar: unudulmağa başlayan sözləri möhkəmləndirirsən.',
    'Review: you strengthen the words you are starting to forget.',
    'explanation',
  ),
  'onb.welcome.lesson': entry(
    'Yeni dərs: söz, ifadə və qayda öyrənirsən.',
    'New lesson: you learn words, phrases and rules.',
    'explanation',
  ),
  'onb.welcome.input': entry(
    'Dinləmə və oxu: hekayə və dialoqlarla qulağını öyrədirsən.',
    'Listening and reading: you train your ear with stories and dialogues.',
    'explanation',
  ),
  'onb.welcome.use': entry(
    'Tətbiq: öyrəndiklərini danışaraq, yazaraq və oynayaraq işlədirsən.',
    'Use: you put it to work by speaking, writing and playing.',
    'explanation',
  ),
  'onb.welcome.free': entry(
    'Limit yoxdur. Bir gün heç öyrənməyə bilərsən, başqa gün üç saat öyrənə bilərsən.',
    'There is no limit. One day you may skip, another day you may learn for three hours.',
    'explanation',
  ),
  'onb.welcome.local': entry(
    'Hesab lazım deyil. İrəliləyişin yalnız bu cihazda saxlanır.',
    'No account needed. Your progress stays on this device only.',
    'explanation',
  ),
  'onb.welcome.start': entry('Başla', 'Start', 'nav'),

  'onb.name.title': entry('Adın nədir?', 'What is your name?', 'instruction'),
  'onb.goal.title': entry(
    'Gündə nə qədər öyrənmək istəyirsən?',
    'How much do you want to learn each day?',
    'instruction',
  ),
  'onb.profile.name': entry('Adın', 'Your name', 'instruction'),
  'onb.profile.nameHint': entry('İstəsən boş burax.', 'Leave it empty if you like.', 'system'),
  'onb.profile.accent': entry(
    'Hansı tələffüzü dinləmək istəyirsən?',
    'Which accent do you want to hear?',
    'instruction',
  ),
  'onb.profile.accentHint': entry(
    'Hər cümləni istənilən vaxt iki tələffüzlə də dinləyə bilərsən.',
    'You can listen to any sentence in both accents at any time.',
    'explanation',
  ),
  'onb.profile.us': entry('Amerika (US)', 'American (US)', 'nav'),
  'onb.profile.uk': entry('Britaniya (UK)', 'British (UK)', 'nav'),
  'onb.profile.sampleOf': entry('Nümunəni dinlə: {accent}', 'Hear a sample: {accent}', 'system'),
  'onb.profile.goal': entry('Gündəlik hədəf', 'Daily target', 'instruction'),
  'onb.profile.goalHint': entry(
    'Bu, limit deyil, yalnız plan üçündür. İstədiyin qədər çox öyrənə bilərsən.',
    'This is not a limit, only a guide for your plan. You can learn as much as you like.',
    'explanation',
  ),
  'onb.profile.minutes': entry('{minutes} dəqiqə', '{minutes} minutes', 'nav'),
  'onb.profile.goal30': entry('Yüngül', 'Light', 'system'),
  'onb.profile.goal45': entry('Orta', 'Medium', 'system'),
  'onb.profile.goal60': entry('Tövsiyə olunur', 'Recommended', 'system'),
  'onb.profile.goal90': entry('Sürətli', 'Fast', 'system'),
  'onb.profile.time': entry(
    'Adətən nə vaxt öyrənirsən?',
    'When do you usually learn?',
    'instruction',
  ),
  'onb.profile.timeHint': entry(
    'İstəyə bağlıdır. Sonra xatırlatma üçün lazım olacaq.',
    'Optional. You will need it later for reminders.',
    'system',
  ),

  'onb.goals.title': entry('Nə üçün öyrənirsən?', 'Why are you learning?', 'instruction'),
  'onb.goals.hint': entry(
    'Bir neçəsini seçə bilərsən. Mövzuları buna uyğun seçəcəyik.',
    'You can pick several. We will choose topics to match.',
    'explanation',
  ),
  'onb.goals.speaking': entry('Danışmaq', 'Speaking', 'nav'),
  'onb.goals.work': entry('İş', 'Work', 'nav'),
  'onb.goals.travel': entry('Səyahət', 'Travel', 'nav'),
  'onb.goals.study': entry('Təhsil', 'Study', 'nav'),
  'onb.goals.fun': entry('Maraq üçün', 'For fun', 'nav'),
  'onb.interests.title': entry(
    'Nə ilə maraqlanırsan?',
    'What are you interested in?',
    'instruction',
  ),
  'onb.interests.business': entry('Biznes', 'Business', 'nav'),
  'onb.interests.music': entry('Musiqi', 'Music', 'nav'),
  'onb.interests.it': entry('IT', 'IT', 'nav'),
  'onb.interests.film': entry('Filmlər', 'Films', 'nav'),
  'onb.interests.games': entry('Oyunlar', 'Games', 'nav'),
  'onb.interests.travel': entry('Səyahət', 'Travel', 'nav'),
  'onb.interests.food': entry('Yemək', 'Food', 'nav'),
  'onb.interests.culture': entry('Mədəniyyət', 'Culture', 'nav'),

  'onb.level.title': entry('Haradan başlayaq?', 'Where shall we start?', 'instruction'),
  'onb.level.zero': entry('Sıfırdan başla', 'Start from zero', 'nav'),
  'onb.level.zeroHint': entry(
    'Əlifba və ilk sözlərlə başlayırıq. Ən rahat yol budur.',
    'We begin with the alphabet and first words. This is the gentlest way.',
    'explanation',
  ),
  'onb.level.test': entry('Səviyyəmi yoxla', 'Check my level', 'nav'),
  'onb.level.testHint': entry(
    '8-15 qısa sual. Cavabı bilmirsənsə, təxmin etmə: «Bilmirəm» seç.',
    '8-15 short questions. If you do not know, do not guess: choose «I do not know».',
    'explanation',
  ),
  'onb.level.later': entry(
    'Nəticəni sonra istənilən vaxt dəyişə bilərsən.',
    'You can change the result at any time later.',
    'explanation',
  ),
  'onb.level.choose': entry('Başlanğıc üsulu', 'How to start', 'system'),

  'onb.placement.title': entry('Səviyyə yoxlaması', 'Level check', 'nav'),
  'onb.placement.progress': entry('Yoxlamanın gedişi', 'Level check progress', 'system'),
  'onb.placement.know': entry('Bilirəm', 'I know it', 'nav'),
  'onb.placement.dontKnow': entry('Bilmirəm', "I don't know", 'nav'),
  'onb.placement.word': entry('Söz', 'Word', 'system'),
  'onb.placement.leaveTitle': entry(
    'Yoxlamanı dayandırırsan?',
    'Stop the level check?',
    'instruction',
  ),
  'onb.placement.leaveBody': entry(
    'Cavabların saxlanılır. İstəsən sonra eyni yerdən davam edə bilərsən.',
    'Your answers are saved. You can continue from the same place later.',
    'explanation',
  ),
  'onb.placement.stay': entry('Yoxlamada qal', 'Stay in the check', 'nav'),
  'onb.placement.leave': entry('Dayandır', 'Stop', 'nav'),
  'onb.placement.errorTitle': entry('Suallar yüklənmədi', "The questions didn't load", 'system'),
  'onb.placement.errorBody': entry(
    'Sual bankı oxunmadı. Səhifəni yenilə və yenidən cəhd et.',
    'The question bank could not be read. Refresh the page and try again.',
    'system',
  ),

  'onb.result.title': entry('Nəticə', 'Result', 'instruction'),
  'onb.result.level': entry('Təxmini səviyyən', 'Your estimated level', 'instruction'),
  'onb.result.low': entry(
    'Sual az oldu, ona görə nəticə dəqiq deyil. Lazım olsa, aşağıdan dəyişə bilərsən.',
    'There were few questions, so the result is rough. You can change it below.',
    'explanation',
  ),
  'onb.result.guess': entry(
    'Bəzi uydurma sözlər sənə tanış göründü, ona görə nəticəni bir az ehtiyatlı hesabladıq.',
    'Some made-up words looked familiar to you, so we calculated the result a little cautiously.',
    'explanation',
  ),
  'onb.result.start': entry('Başlanğıc bölmə', 'Starting unit', 'instruction'),
  'onb.result.accept': entry('Bu bölmədən başla', 'Start from this unit', 'nav'),
  'onb.result.change': entry('Başqa bölmə seç', 'Choose another unit', 'nav'),
  'onb.result.again': entry('Yoxlamanı təkrarla', 'Retake the check', 'nav'),
  'onb.result.capped': entry(
    'Bu yoxlamada {level} səviyyəsindən yuxarı sual hələ yoxdur. Real səviyyən daha yüksək ola bilər.',
    'This check has no questions above level {level} yet. Your real level may be higher.',
    'explanation',
  ),
  'onb.result.noUnit': entry(
    'Bu səviyyə üçün dərslər hələ hazır deyil. Ən yaxın hazır bölmədən başlayırıq.',
    'Lessons for this level are not ready yet. We start from the closest ready unit.',
    'explanation',
  ),

  'onb.check.title': entry('Səviyyəni yoxla', 'Check your level', 'instruction'),
  'onb.check.current': entry('İndiki səviyyən', 'Your current level', 'instruction'),
  'onb.check.why': entry(
    'İngilis dilin irəliləyibsə və ya ilk nəticə sənə uyğun gəlməyibsə, yenidən yoxla.',
    'If your English has improved or the first result did not fit you, check again.',
    'explanation',
  ),
  'onb.check.safe': entry(
    'Heç nə silinmir. Bölmələrin, kartların və xalların olduğu kimi qalır.',
    'Nothing is deleted. Your units, cards and points stay as they are.',
    'explanation',
  ),
  'onb.check.begin': entry('Yoxlamaya başla', 'Start the check', 'nav'),
  'onb.check.unit': entry(
    'Hansı bölmədən davam edək?',
    'Which unit shall we continue from?',
    'instruction',
  ),
  'onb.check.forward': entry(
    'Səni «{unit}» bölməsinə keçiririk. Bitirdiyin bölmələr olduğu kimi qalır.',
    'We move you to «{unit}». Your finished units stay as they are.',
    'explanation',
  ),
  'onb.check.stay': entry(
    'Olduğun yerdən davam edirsən. Nəticəni yadda saxlayırıq.',
    'You carry on from where you are. We save the result.',
    'explanation',
  ),
  'onb.check.back': entry(
    '«{unit}» bölməsinə qayıdırsan. Heç nə silinmir.',
    'You go back to «{unit}». Nothing is deleted.',
    'explanation',
  ),
  'onb.check.below': entry(
    'Nəticə indiki yerindən aşağıdır. Qısa yoxlama hər şeyi göstərmir, ona görə yerini saxlayırıq.',
    'The result is below where you are. A short check does not show everything, so we keep your place.',
    'explanation',
  ),
  'onb.check.actionForward': entry('Bu bölməyə keç', 'Move to this unit', 'nav'),
  'onb.check.actionStay': entry('Yerimdə qal', 'Stay where I am', 'nav'),
  'onb.check.actionBack': entry('Geri qayıt', 'Go back', 'nav'),
  'onb.check.confirmTitle': entry('Geri qayıdırsan?', 'Go back?', 'instruction'),
  'onb.check.confirmBody': entry(
    'Bundan sonra «{unit}» bölməsindən davam edəcəksən. Heç nə silinmir: bitirdiyin bölmələr, kartların və xalların olduğu kimi qalır.',
    'From now on you continue from «{unit}». Nothing is deleted: your finished units, cards and points stay as they are.',
    'explanation',
  ),
  'onb.check.savedMoved': entry('Yeni yerin: «{unit}».', 'Your new place: «{unit}».', 'system'),
  'onb.check.savedStay': entry('Yoxlama yadda saxlandı.', 'The check is saved.', 'system'),
} as const;

registerDictionary(onboarding);
