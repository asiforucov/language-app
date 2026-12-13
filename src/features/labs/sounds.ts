import type { ErrorTag } from '@/engine/error-tags';

export type LipShape = 'neutral' | 'round' | 'spread';
export type Point = readonly [number, number];

export interface Articulation {
  tip: Point;
  top: Point;
  back: Point;
  lips: LipShape;
  voiced: boolean;
  nasal: boolean;
  air: boolean;
}

export interface SoundEntry {
  id: string;
  symbol: string;
  word: string;
  ipa: string;
  tipAz: string;
  slipAz: string;
  pairs: readonly (readonly [string, string])[];
  tag: ErrorTag | null;
  articulation: Articulation;
}

export const SOUNDS: readonly SoundEntry[] = [
  {
    id: 'theta',
    symbol: 'θ',
    word: 'think',
    ipa: '/θɪŋk/',
    tipAz: 'Dilin ucunu dişlərinin arasına qoy və havanı yumşaq üfür. Bu səs «s» və ya «t» deyil.',
    slipAz: 'Çox vaxt «s» və ya «t» deyilir: «sink», «tink».',
    pairs: [
      ['think', 'sink'],
      ['three', 'tree'],
      ['thank', 'tank'],
      ['path', 'pass'],
    ],
    tag: 'sound-th',
    articulation: {
      tip: [36, 76],
      top: [90, 86],
      back: [138, 100],
      lips: 'neutral',
      voiced: false,
      nasal: false,
      air: true,
    },
  },
  {
    id: 'eth',
    symbol: 'ð',
    word: 'this',
    ipa: '/ðɪs/',
    tipAz: 'θ ilə eyni yerdə deyilir, amma səs tellərin titrəyir. Bu səs «z» və ya «d» deyil.',
    slipAz: 'Çox vaxt «z» və ya «d» deyilir: «zis», «dis».',
    pairs: [
      ['then', 'den'],
      ['they', 'day'],
      ['breathe', 'breeze'],
    ],
    tag: 'sound-th',
    articulation: {
      tip: [36, 76],
      top: [90, 86],
      back: [138, 100],
      lips: 'neutral',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'w',
    symbol: 'w',
    word: 'west',
    ipa: '/west/',
    tipAz: 'Dodaqlarını yuvarlaqla, sonra aç. Dişlərin dodağa toxunmur, ona görə bu «v» deyil.',
    slipAz: '«w» əvəzinə «v» deyilir: «vest».',
    pairs: [
      ['west', 'vest'],
      ['wine', 'vine'],
      ['wet', 'vet'],
      ['while', 'vile'],
    ],
    tag: 'sound-w-v',
    articulation: {
      tip: [62, 96],
      top: [112, 68],
      back: [140, 82],
      lips: 'round',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'ae',
    symbol: 'æ',
    word: 'cat',
    ipa: '/kæt/',
    tipAz: 'Azərbaycan dilindəki «ə» buna çox yaxındır. «cat» sözünü «kət» kimi de.',
    slipAz: 'Əsasən problem olmur. Bu səsi dayaq kimi işlət.',
    pairs: [
      ['bad', 'bed'],
      ['man', 'men'],
      ['sat', 'set'],
    ],
    tag: null,
    articulation: {
      tip: [52, 98],
      top: [80, 94],
      back: [136, 100],
      lips: 'spread',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'schwa',
    symbol: 'ə',
    word: 'about',
    ipa: '/əˈbaʊt/',
    tipAz:
      'Ən qısa və ən tənbəl saitdir. Ağzını açmadan, çox qısa de. «ı» səsindən başlaya bilərsən.',
    slipAz: 'Hər saiti tam deyirsən, ona görə ritm robot kimi olur.',
    pairs: [],
    tag: null,
    articulation: {
      tip: [56, 92],
      top: [96, 82],
      back: [138, 98],
      lips: 'neutral',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'short-long-i',
    symbol: 'ɪ / iː',
    word: 'ship, sheep',
    ipa: '/ʃɪp/, /ʃiːp/',
    tipAz:
      'Uzun «iː» daha gərgin və uzundur, qısa «ɪ» boş və qısadır. Fərqi uzunluqla və gərginliklə eşit.',
    slipAz: 'Azərbaycan dilində saitin uzunluğu mənanı dəyişmir, ona görə ikisi qarışır.',
    pairs: [
      ['ship', 'sheep'],
      ['live', 'leave'],
      ['sit', 'seat'],
      ['full', 'fool'],
    ],
    tag: 'sound-vowel-length',
    articulation: {
      tip: [54, 84],
      top: [76, 64],
      back: [136, 96],
      lips: 'spread',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'cup',
    symbol: 'ʌ',
    word: 'cup',
    ipa: '/kʌp/',
    tipAz: '«cup» sözünü «kap» kimi de, amma səs daha qısadır.',
    slipAz: 'Əsasən problem olmur.',
    pairs: [
      ['cup', 'cap'],
      ['much', 'match'],
    ],
    tag: null,
    articulation: {
      tip: [52, 96],
      top: [100, 90],
      back: [136, 100],
      lips: 'neutral',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'bird',
    symbol: 'ɜː',
    word: 'bird',
    ipa: '/bɜːd/',
    tipAz:
      'Azərbaycan dilindəki «ö» yaxşı başlanğıcdır: «bird» təqribən «börd» kimidir. «r» yumşaq eşidilməlidir.',
    slipAz: '«r» çox sərt çıxır və ya saitin səsi yanlış olur.',
    pairs: [
      ['bird', 'bud'],
      ['work', 'walk'],
    ],
    tag: null,
    articulation: {
      tip: [58, 90],
      top: [98, 78],
      back: [138, 96],
      lips: 'neutral',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'ng',
    symbol: 'ŋ',
    word: 'sing',
    ipa: '/sɪŋ/',
    tipAz: 'Burundan çıxan «n»: dilin arxası yuxarı damağa dəyir. Sonda ayrıca «q» səsi eşidilmir.',
    slipAz: 'Sonda əlavə bir səs qoşulur və ya sadəcə «n» deyilir.',
    pairs: [
      ['sin', 'sing'],
      ['thin', 'thing'],
      ['ran', 'rang'],
    ],
    tag: null,
    articulation: {
      tip: [60, 98],
      top: [120, 58],
      back: [140, 66],
      lips: 'neutral',
      voiced: true,
      nasal: true,
      air: false,
    },
  },
  {
    id: 'r',
    symbol: 'r',
    word: 'red',
    ipa: '/red/',
    tipAz: 'İngilis «r» səsində dil heç yerə toxunmur. Dilin ucunu azca geri qıvır, titrətmə.',
    slipAz: 'Azərbaycan «r» səsi dilin vurulması ilə çıxır, ingilis dilində isə belə deyil.',
    pairs: [],
    tag: null,
    articulation: {
      tip: [76, 70],
      top: [100, 82],
      back: [138, 98],
      lips: 'round',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'h',
    symbol: 'h',
    word: 'hot',
    ipa: '/hɒt/',
    tipAz: 'Yumşaq nəfəsdir, şüşəni buğlandırırmış kimi. Boğazı sıxma.',
    slipAz: 'Bəzən boğazdan sərt «x» kimi deyilir.',
    pairs: [],
    tag: null,
    articulation: {
      tip: [52, 98],
      top: [92, 94],
      back: [136, 100],
      lips: 'neutral',
      voiced: false,
      nasal: false,
      air: true,
    },
  },
  {
    id: 'final-voicing',
    symbol: 'b d g',
    word: 'bad, dog, eyes',
    ipa: '/bæd/, /dɒɡ/, /aɪz/',
    tipAz: 'Sondakı səsli samiti səsli saxla və ondan əvvəlki saiti bir az uzat.',
    slipAz:
      'Azərbaycan dilində sonda samit karlaşır: «kitab» kimi yox, «kitap» kimi deyilir. İngiliscədə «bad» sözü «bat» olmamalıdır.',
    pairs: [
      ['bad', 'bat'],
      ['dog', 'dock'],
      ['eyes', 'ice'],
      ['prize', 'price'],
    ],
    tag: 'sound-final-voicing',
    articulation: {
      tip: [48, 60],
      top: [88, 86],
      back: [138, 100],
      lips: 'neutral',
      voiced: true,
      nasal: false,
      air: false,
    },
  },
  {
    id: 'clusters',
    symbol: 'st sp str',
    word: 'student, sport, street',
    ipa: '/ˈstjuːdnt/, /spɔːt/, /striːt/',
    tipAz: 'Əvvəlcə sızıltılı «s» de və saiti arada deyil, birbaşa növbəti səsə keç.',
    slipAz: 'Əvvələ əlavə sait qoşulur: «istudent», «ispor».',
    pairs: [],
    tag: null,
    articulation: {
      tip: [50, 66],
      top: [90, 84],
      back: [138, 100],
      lips: 'spread',
      voiced: false,
      nasal: false,
      air: true,
    },
  },
];

export interface PhraseEntry {
  text: string;
  ipa: string;
  noteAz: string;
}

export const WEAK_FORMS: readonly PhraseEntry[] = [
  {
    text: 'I can swim.',
    ipa: '/aɪ kən swɪm/',
    noteAz: '«can» zəifdir: «kən». Vurğu «swim» sözündədir.',
  },
  {
    text: 'I can’t swim.',
    ipa: '/aɪ kɑːnt swɪm/',
    noteAz: '«can’t» tam və uzun deyilir: bu fərq mənanı dəyişir.',
  },
  {
    text: 'Come to the park.',
    ipa: '/kʌm tə ðə pɑːk/',
    noteAz: '«to» və «the» zəifdir: «tə», «ðə».',
  },
  { text: 'A cup of tea.', ipa: '/ə kʌp əv tiː/', noteAz: '«of» zəifdir: «əv».' },
  { text: 'This is for you.', ipa: '/ðɪs ɪz fə juː/', noteAz: '«for» zəifdir: «fə».' },
  { text: 'Tea and coffee.', ipa: '/tiː ən ˈkɒfi/', noteAz: '«and» zəifdir: «ən».' },
];

export const CONNECTED_SPEECH: readonly PhraseEntry[] = [
  {
    text: 'What do you want?',
    ipa: '/wɒt dʒə wɒnt/',
    noteAz: 'Sözlər bir-birinə qoşulur: «do you» təqribən «dʒə» kimi eşidilir.',
  },
  {
    text: 'I want to go.',
    ipa: '/aɪ wɒnə ɡəʊ/',
    noteAz: 'Danışıqda «want to» çox vaxt «wanna» kimi səslənir.',
  },
  { text: 'Pick it up.', ipa: '/ˈpɪk ɪt ʌp/', noteAz: 'Samit sonrakı saitə keçir: «pi-ki-tap».' },
  {
    text: 'An apple a day.',
    ipa: '/ən ˈæpl ə ˈdeɪ/',
    noteAz: '«an» və «apple» bir söz kimi eşidilir: «ə-næpl».',
  },
];
