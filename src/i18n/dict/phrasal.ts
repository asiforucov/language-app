import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const phrasal = {
  'phrasal.title': entry('Frazal feillər', 'Phrasal verbs', 'nav'),
  'phrasal.lead': entry(
    'Feil bir hissəciklə birləşəndə yeni məna yaranır: «give up» əl çəkmək deməkdir. Hissəciyə və ya mövzuya görə seç, dinlə və məşq et.',
    'A verb plus a particle makes a new meaning: "give up" means to stop trying. Pick by particle or topic, listen and practise.',
    'explanation',
  ),
  'phrasal.legend': entry(
    'Ayrılan: obyekt feillə hissəciyin arasına düşə bilər («turn the light off»). Ayrılmayan: obyekt hissəcikdən sonra gəlir («look after a child»).',
    'Separable: the object can go between the verb and the particle ("turn the light off"). Inseparable: the object comes after the particle ("look after a child").',
    'explanation',
  ),
  'phrasal.search': entry('Frazal feil axtar', 'Find a phrasal verb', 'system'),
  'phrasal.searchHint': entry(
    'İngiliscə feil və ya Azərbaycanca məna yaz.',
    'Type an English verb or an Azerbaijani meaning.',
    'explanation',
  ),
  'phrasal.particle': entry('Hissəcik', 'Particle', 'system'),
  'phrasal.topic': entry('Mövzu', 'Topic', 'system'),
  'phrasal.all': entry('Hamısı', 'All', 'system'),
  'phrasal.count': entry('{count} frazal feil', '{count} phrasal verbs', 'system'),
  'phrasal.separable': entry('Ayrılan', 'Separable', 'system'),
  'phrasal.inseparable': entry('Ayrılmayan', 'Inseparable', 'system'),
  'phrasal.topic.daily': entry('Gündəlik həyat', 'Daily life', 'system'),
  'phrasal.topic.business': entry('İş', 'Work', 'system'),
  'phrasal.topic.it': entry('IT', 'IT', 'system'),
  'phrasal.topic.travel': entry('Səyahət', 'Travel', 'system'),
  'phrasal.topic.people': entry('İnsanlar', 'People', 'system'),
  'phrasal.topic.home': entry('Ev', 'Home', 'system'),
  'phrasal.topic.study': entry('Təhsil', 'Study', 'system'),
  'phrasal.topic.money': entry('Pul', 'Money', 'system'),
  'phrasal.topic.health': entry('Sağlamlıq', 'Health', 'system'),
  'phrasal.topic.food': entry('Yemək', 'Food', 'system'),
  'phrasal.rows': entry('Siyahını göstər', 'Show the list', 'nav'),
  'phrasal.practice': entry('Məşq et', 'Practise', 'nav'),
  'phrasal.addVisible': entry(
    'Görünənləri kartlara əlavə et',
    'Add the visible ones to my cards',
    'nav',
  ),
  'phrasal.addOne': entry('Kartlara əlavə et', 'Add to my cards', 'nav'),
  'phrasal.inCards': entry('Kartlardadır', 'In your cards', 'system'),
  'phrasal.added': entry(
    '{count} frazal feil kartlara əlavə olundu',
    '{count} phrasal verbs added to your cards',
    'system',
  ),
  'phrasal.nothingNew': entry(
    'Bu feillər artıq kartlarındadır',
    'These verbs are already in your cards',
    'system',
  ),
  'phrasal.listenVerb': entry('Dinlə: {verb}', 'Listen: {verb}', 'system'),
  'phrasal.listenExample': entry('Nümunəni dinlə: {verb}', 'Hear the example: {verb}', 'system'),
  'phrasal.none': entry('Heç nə tapılmadı', 'Nothing found', 'system'),
  'phrasal.noneBody': entry(
    'Başqa söz yaz və ya filtrləri dəyiş.',
    'Try another word or change the filters.',
    'explanation',
  ),
  'phrasal.empty': entry(
    'Frazal feillər hələ yüklənməyib.',
    'The phrasal verbs are not loaded yet.',
    'system',
  ),
  'phrasal.error': entry('Frazal feillər yüklənmədi', "The phrasal verbs didn't load", 'system'),
  'phrasal.practice.back': entry('Frazal feillərə qayıt', 'Back to the phrasal verbs', 'nav'),
  'phrasal.practice.title': entry('Frazal feillər: məşq', 'Phrasal verbs: practice', 'system'),
  'phrasal.practice.empty': entry('Məşq üçün feil tapılmadı', 'No verbs to practise', 'system'),
  'phrasal.practice.emptyBody': entry(
    'Frazal feillərə qayıdıb filtrləri dəyiş.',
    'Go back and change the filters.',
    'explanation',
  ),
} as const;

registerDictionary(phrasal);
