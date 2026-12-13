import { cheats } from './cheats';
import { course } from './course';
import { credits } from './credits';
import { errors } from './errors';
import { extras } from './extras';
import { games } from './games';
import { focus } from './focus';
import { gami } from './gami';
import { help } from './help';
import { journal } from './journal';
import { labs } from './labs';
import { lexicon } from './lexicon';
import { lesson } from './lesson';
import { media } from './media';
import { offline } from './offline';
import { passport } from './passport';
import { phrasal } from './phrasal';
import { reflection } from './reflection';
import { settings } from './settings';
import { onboarding } from './onboarding';
import { shell } from './shell';
import { stats } from './stats';
import { today } from './today';
import { toolkits } from './toolkits';
import { ui } from './ui';
import { verbs } from './verbs';
import { words } from './words';

export const dictionary = {
  ...shell,
  ...ui,
  ...lesson,
  ...today,
  ...onboarding,
  ...course,
  ...words,
  ...lexicon,
  ...errors,
  ...labs,
  ...games,
  ...gami,
  ...media,
  ...passport,
  ...toolkits,
  ...verbs,
  ...phrasal,
  ...cheats,
  ...extras,
  ...settings,
  ...offline,
  ...credits,
  ...help,
  ...reflection,
  ...journal,
  ...focus,
  ...stats,
} as const;
