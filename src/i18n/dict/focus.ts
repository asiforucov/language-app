import { registerDictionary } from '../dictionary';
import { entry } from '../types';

export const focus = {
  'focus.pomodoro.left': entry('{minutes} dəq', '{minutes} min', 'system'),
  'focus.pomodoro.label': entry('Fasiləyə qalan vaxt', 'Time until the break', 'system'),
  'focus.break.title': entry('Fasilə vaxtıdır', 'Time for a break', 'system'),
  'focus.break.body': entry(
    'Beş dəqiqə dayan: qalx, su iç, gözlərini ekrandan ayır.',
    'Take five minutes: stand up, drink some water, look away from the screen.',
    'explanation',
  ),
  'focus.break.left': entry('Qalan vaxt: {time}', 'Time left: {time}', 'system'),
  'focus.break.over': entry('Fasilə bitdi.', 'The break is over.', 'system'),
  'focus.break.skip': entry('Fasiləni keç', 'Skip the break', 'nav'),
  'focus.stretch.title': entry('30 saniyəlik uzanma', '30-second stretch', 'system'),
  'focus.stretch.body': entry(
    'Çiyinlərini yavaşca çevir, boynunu hər tərəfə əy, qollarını yuxarı uzat.',
    'Roll your shoulders slowly, tilt your neck to each side, reach your arms up.',
    'explanation',
  ),
  'focus.stretch.start': entry('Uzanmanı başlat', 'Start the stretch', 'nav'),
  'focus.stretch.seconds': entry('{seconds} saniyə', '{seconds} seconds', 'system'),
  'focus.stretch.done': entry('Əla, bitdi.', 'Nice, done.', 'system'),
  'focus.song.title': entry('Fasilədə mahnı dinlə', 'Listen to a song', 'system'),
  'focus.song.link': entry('Mahnılara bax', 'See the songs', 'nav'),
  'focus.newTab': entry('yeni pəncərədə açılır', 'opens in a new window', 'system'),
} as const;

registerDictionary(focus);
