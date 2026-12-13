import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const gami = {
  'gami.quest.done': entry('Tapşırıq tamamlandı', 'Quest complete', 'system'),
  'gami.quest.xp': entry('{title}: {xp} xal qazandın', '{title}: you earned {xp} XP', 'system'),
  'gami.achievement.message': entry(
    'Yeni nailiyyət: {description}',
    'New achievement: {description}',
    'system',
  ),
  'gami.quests.title': entry('Tapşırıqlar', 'Quests', 'nav'),
  'gami.quests.lead': entry(
    'Bunlar könüllüdür. Etməsən də heç nə itirmirsən.',
    'These are optional. Skipping them costs nothing.',
    'explanation',
  ),
  'gami.quests.daily': entry('Bu gün', 'Today', 'nav'),
  'gami.quests.weekly': entry('Bu həftə', 'This week', 'nav'),
  'gami.quests.progress': entry('{progress} / {target}', '{progress} of {target}', 'system'),
  'gami.quests.reward': entry('+{xp} xal', '+{xp} XP', 'system'),
  'gami.quests.done': entry('Tamamlandı', 'Done', 'system'),
} as const;

registerDictionary(gami);
