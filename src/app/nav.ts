import {
  BookA,
  BookOpenText,
  Briefcase,
  ChartNoAxesColumn,
  CircleHelp,
  Clapperboard,
  Compass,
  FileText,
  FlaskConical,
  Gamepad2,
  Layers,
  Library,
  Map as MapIcon,
  NotebookPen,
  Puzzle,
  Scale,
  Settings,
  Shuffle,
  Stamp,
  Target,
  TriangleAlert,
  User,
  type LucideIcon,
} from 'lucide-react';
import type { DictKey } from '@/i18n/dictionary';

export interface NavItem {
  id: string;
  to: string;
  icon: LucideIcon;
  label: DictKey;
  description?: DictKey;
  prefixes: readonly string[];
  badge?: 'due';
  chord?: string;
}

export const NAV = {
  today: {
    id: 'today',
    to: '/today',
    icon: Target,
    label: 'nav.today',
    prefixes: ['/today'],
    chord: 'g t',
  },
  map: {
    id: 'map',
    to: '/map',
    icon: MapIcon,
    label: 'nav.map',
    prefixes: ['/map', '/level', '/unit'],
    chord: 'g m',
  },
  review: {
    id: 'review',
    to: '/review',
    icon: Layers,
    label: 'nav.review',
    prefixes: ['/review'],
    badge: 'due',
    chord: 'g r',
  },
  words: {
    id: 'words',
    to: '/words',
    icon: BookA,
    label: 'nav.words',
    description: 'hub.wordsDesc',
    prefixes: ['/words', '/dictionary'],
    chord: 'g w',
  },
  lexicon: {
    id: 'lexicon',
    to: '/lexicon',
    icon: Library,
    label: 'nav.lexicon',
    description: 'hub.lexiconDesc',
    prefixes: ['/lexicon'],
  },
  grammar: {
    id: 'grammar',
    to: '/grammar',
    icon: BookOpenText,
    label: 'nav.grammar',
    description: 'hub.grammarDesc',
    prefixes: ['/grammar'],
  },
  verbs: {
    id: 'verbs',
    to: '/verbs',
    icon: Shuffle,
    label: 'nav.verbs',
    description: 'hub.verbsDesc',
    prefixes: ['/verbs'],
  },
  phrasal: {
    id: 'phrasal',
    to: '/phrasal',
    icon: Puzzle,
    label: 'nav.phrasal',
    description: 'hub.phrasalDesc',
    prefixes: ['/phrasal'],
  },
  journal: {
    id: 'journal',
    to: '/journal',
    icon: NotebookPen,
    label: 'nav.journal',
    description: 'hub.journalDesc',
    prefixes: ['/journal'],
  },
  cheats: {
    id: 'cheats',
    to: '/cheats',
    icon: FileText,
    label: 'nav.cheats',
    description: 'hub.cheatsDesc',
    prefixes: ['/cheats'],
  },
  lab: {
    id: 'lab',
    to: '/lab/listen',
    icon: FlaskConical,
    label: 'nav.lab',
    description: 'hub.labDesc',
    prefixes: ['/lab'],
  },
  games: {
    id: 'games',
    to: '/games',
    icon: Gamepad2,
    label: 'nav.games',
    description: 'hub.gamesDesc',
    prefixes: ['/games'],
  },
  tools: {
    id: 'tools',
    to: '/tools/business',
    icon: Briefcase,
    label: 'nav.tools',
    description: 'hub.toolsDesc',
    prefixes: ['/tools'],
  },
  media: {
    id: 'media',
    to: '/media',
    icon: Clapperboard,
    label: 'nav.media',
    description: 'hub.mediaDesc',
    prefixes: ['/media'],
  },
  errors: {
    id: 'errors',
    to: '/errors',
    icon: TriangleAlert,
    label: 'nav.errors',
    description: 'hub.errorsDesc',
    prefixes: ['/errors'],
  },
  passport: {
    id: 'passport',
    to: '/passport',
    icon: Stamp,
    label: 'nav.passport',
    description: 'hub.passportDesc',
    prefixes: ['/passport', '/checkpoint'],
  },
  stats: {
    id: 'stats',
    to: '/stats',
    icon: ChartNoAxesColumn,
    label: 'nav.stats',
    description: 'hub.statsDesc',
    prefixes: ['/stats'],
  },
  settings: {
    id: 'settings',
    to: '/settings',
    icon: Settings,
    label: 'nav.settings',
    description: 'hub.settingsDesc',
    prefixes: ['/settings'],
    chord: 'g s',
  },
  help: {
    id: 'help',
    to: '/help',
    icon: CircleHelp,
    label: 'nav.help',
    description: 'hub.helpDesc',
    prefixes: ['/help'],
  },
  credits: {
    id: 'credits',
    to: '/credits',
    icon: Scale,
    label: 'nav.credits',
    description: 'hub.creditsDesc',
    prefixes: ['/credits'],
  },
  explore: {
    id: 'explore',
    to: '/explore',
    icon: Compass,
    label: 'nav.explore',
    prefixes: [
      '/explore',
      '/words',
      '/lexicon',
      '/dictionary',
      '/grammar',
      '/verbs',
      '/phrasal',
      '/cheats',
      '/journal',
      '/lab',
      '/games',
      '/tools',
      '/media',
      '/errors',
    ],
  },
  me: {
    id: 'me',
    to: '/me',
    icon: User,
    label: 'nav.me',
    prefixes: ['/me', '/passport', '/checkpoint', '/stats', '/settings', '/help', '/credits'],
  },
} as const satisfies Record<string, NavItem>;

const RAIL_EXPLORE: NavItem = {
  ...NAV.explore,
  prefixes: ['/explore', '/verbs', '/phrasal', '/cheats', '/journal', '/errors'],
};

export const RAIL_MAIN: readonly NavItem[] = [
  NAV.today,
  NAV.map,
  NAV.review,
  NAV.words,
  NAV.lexicon,
  NAV.grammar,
  NAV.lab,
  NAV.games,
  NAV.tools,
  NAV.media,
  RAIL_EXPLORE,
];

export const RAIL_MORE: readonly NavItem[] = [NAV.passport, NAV.stats, NAV.settings, NAV.help];

export const TABS: readonly NavItem[] = [
  { ...NAV.today },
  { ...NAV.map, label: 'nav.mapShort' },
  NAV.review,
  NAV.explore,
  NAV.me,
];

export const EXPLORE_ITEMS: readonly NavItem[] = [
  NAV.lexicon,
  NAV.words,
  NAV.grammar,
  NAV.verbs,
  NAV.phrasal,
  NAV.lab,
  NAV.games,
  NAV.tools,
  NAV.media,
  NAV.cheats,
  NAV.journal,
  NAV.errors,
];

export const ME_ITEMS: readonly NavItem[] = [
  NAV.passport,
  NAV.stats,
  NAV.settings,
  NAV.help,
  NAV.credits,
];

export const PALETTE_PAGES: readonly NavItem[] = [
  NAV.today,
  NAV.map,
  NAV.review,
  NAV.words,
  NAV.lexicon,
  NAV.grammar,
  NAV.verbs,
  NAV.phrasal,
  NAV.lab,
  NAV.games,
  NAV.tools,
  NAV.media,
  NAV.cheats,
  NAV.journal,
  NAV.errors,
  NAV.passport,
  NAV.stats,
  NAV.settings,
  NAV.help,
  NAV.credits,
];

export function isActivePath(item: Pick<NavItem, 'prefixes'>, pathname: string): boolean {
  return item.prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
