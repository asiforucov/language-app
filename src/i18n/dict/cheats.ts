import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const cheats = {
  'cheats.title': entry('Qısa arayışlar', 'Cheat sheets', 'nav'),
  'cheats.lead': entry(
    'Lazım olan qaydalar və siyahılar bir yerdə. A4 kağıza çap etməyə hazırdır.',
    'The rules and lists you need in one place. Ready to print on A4.',
    'explanation',
  ),
  'cheats.print': entry('Çap et', 'Print', 'nav'),
  'cheats.switcher': entry('Arayış seç', 'Choose a sheet', 'system'),
  'cheats.sheet.grammar': entry('Qrammatika', 'Grammar', 'nav'),
  'cheats.sheet.verbs': entry('Qaydasız feillər', 'Irregular verbs', 'nav'),
  'cheats.sheet.phrasal': entry('Frazal feillər', 'Phrasal verbs', 'nav'),
  'cheats.sheet.phrases': entry('İfadələr', 'Phrases', 'nav'),
  'cheats.grammar.lead': entry(
    'Hər qaydanın qısa xülasəsi, cədvəli və iki nümunəsi.',
    'A short summary, table and two examples for each rule.',
    'explanation',
  ),
  'cheats.verbs.lead': entry(
    'V1: əsas forma. V2: keçmiş zaman. V3: «have» ilə işlənən forma.',
    'V1: base form. V2: past simple. V3: the form used after "have".',
    'explanation',
  ),
  'cheats.phrasal.lead': entry(
    'Hissəciyə görə qruplaşdırılmış frazal feillər.',
    'Phrasal verbs grouped by particle.',
    'explanation',
  ),
  'cheats.phrases.lead': entry(
    'Alət dəstindən seçdiyin bölmənin ifadələri.',
    'The phrases of the toolkit section you pick.',
    'explanation',
  ),
  'cheats.phrases.toolkit': entry('Alət dəsti', 'Toolkit', 'system'),
  'cheats.phrases.section': entry('Bölmə', 'Section', 'system'),
  'cheats.empty': entry(
    'Bu arayış üçün məzmun hələ yüklənməyib.',
    'The content for this sheet is not loaded yet.',
    'system',
  ),
  'cheats.error': entry('Arayış yüklənmədi', "The sheet didn't load", 'system'),
  'cheats.brand': entry('NarEnglish', 'NarEnglish', 'system'),
} as const;

registerDictionary(cheats);
