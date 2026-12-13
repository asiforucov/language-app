import {
  BookA,
  BookOpenText,
  Briefcase,
  ChartNoAxesColumn,
  CircleHelp,
  Clapperboard,
  FileText,
  FlaskConical,
  Gamepad2,
  Headphones,
  Layers,
  Library,
  Map as MapIcon,
  Mic,
  NotebookPen,
  PenLine,
  Puzzle,
  Scale,
  Settings,
  Shuffle,
  Stamp,
  Target,
  TriangleAlert,
  Languages,
  Flag,
} from 'lucide-react';
import { Outlet, redirect, type RouteObject } from 'react-router';
import { RouteError } from '@/features/errors/RouteError';
import { DEV_TOOLS } from './dev-tools';
import { AppLayout } from './layouts/AppLayout';
import type { RouteHandle } from './route-handle';
import { RootLayout } from './RootLayout';

const appRoutes: RouteObject[] = [
  {
    path: 'today',
    lazy: () => import('@/features/today/today.route'),
    handle: { titleKey: 'nav.today', icon: Target } satisfies RouteHandle,
  },
  {
    path: 'explore',
    lazy: () => import('@/features/explore/explore.route'),
    handle: { titleKey: 'nav.explore' } satisfies RouteHandle,
  },
  {
    path: 'me',
    lazy: () => import('@/features/me/me.route'),
    handle: { titleKey: 'nav.me' } satisfies RouteHandle,
  },
  {
    path: 'map',
    lazy: () => import('@/features/course/map.route'),
    handle: { titleKey: 'nav.map', icon: MapIcon } satisfies RouteHandle,
  },
  {
    path: 'level/:level',
    lazy: () => import('@/features/course/level.route'),
    handle: { titleKey: 'nav.level', icon: MapIcon } satisfies RouteHandle,
  },
  {
    path: 'unit/:unitId',
    lazy: () => import('@/features/course/unit.route'),
    handle: { titleKey: 'nav.unit', icon: MapIcon } satisfies RouteHandle,
  },
  {
    path: 'words/new',
    lazy: () => import('@/features/words/new-card.route'),
    handle: { titleKey: 'words.new.title', icon: BookA } satisfies RouteHandle,
  },
  {
    path: 'words/:itemId?',
    lazy: () => import('@/features/words/words.route'),
    handle: { titleKey: 'nav.words', icon: BookA } satisfies RouteHandle,
  },
  {
    path: 'lexicon',
    lazy: () => import('@/features/lexicon/lexicon.route'),
    handle: { titleKey: 'nav.lexicon', icon: Library } satisfies RouteHandle,
  },
  {
    path: 'dictionary/:itemId?',
    lazy: () => import('@/features/words/dictionary.route'),
    handle: { titleKey: 'nav.dictionary', icon: Languages } satisfies RouteHandle,
  },
  {
    path: 'grammar',
    lazy: () => import('@/features/handbook/grammar.route'),
    handle: { titleKey: 'nav.grammar', icon: BookOpenText } satisfies RouteHandle,
  },
  {
    path: 'grammar/:gid',
    lazy: () => import('@/features/handbook/grammar-detail.route'),
    handle: { titleKey: 'nav.grammar', icon: BookOpenText } satisfies RouteHandle,
  },
  {
    path: 'lab/listen',
    lazy: () => import('@/features/labs/listen.route'),
    handle: { titleKey: 'nav.listen', icon: Headphones } satisfies RouteHandle,
  },
  {
    path: 'lab/pronounce',
    lazy: () => import('@/features/labs/pronounce.route'),
    handle: { titleKey: 'nav.pronounce', icon: FlaskConical } satisfies RouteHandle,
  },
  {
    path: 'lab/speak',
    lazy: () => import('@/features/labs/speak.route'),
    handle: { titleKey: 'nav.speak', icon: Mic } satisfies RouteHandle,
  },
  {
    path: 'lab/read',
    lazy: () => import('@/features/labs/read.route'),
    handle: { titleKey: 'nav.read', icon: BookOpenText } satisfies RouteHandle,
  },
  {
    path: 'lab/read/:storyId',
    lazy: () => import('@/features/reader/story.route'),
    handle: { titleKey: 'nav.story', icon: BookOpenText } satisfies RouteHandle,
  },
  {
    path: 'lab/write',
    lazy: () => import('@/features/labs/write.route'),
    handle: { titleKey: 'nav.write', icon: PenLine } satisfies RouteHandle,
  },
  {
    path: 'lab/write/:taskId',
    lazy: () => import('@/features/labs/write-task.route'),
    handle: { titleKey: 'nav.write', icon: PenLine } satisfies RouteHandle,
  },
  {
    path: 'games',
    lazy: () => import('@/features/games/games.route'),
    handle: { titleKey: 'nav.games', icon: Gamepad2 } satisfies RouteHandle,
  },
  {
    path: 'tools/:toolkit',
    lazy: () => import('@/features/toolkits/toolkit.route'),
    handle: { titleKey: 'nav.toolkit', icon: Briefcase } satisfies RouteHandle,
  },
  {
    path: 'media',
    lazy: () => import('@/features/media/media.route'),
    handle: { titleKey: 'nav.media', icon: Clapperboard } satisfies RouteHandle,
  },
  {
    path: 'verbs',
    lazy: () => import('@/features/verbs/verbs.route'),
    handle: { titleKey: 'nav.verbs', icon: Shuffle } satisfies RouteHandle,
  },
  {
    path: 'phrasal',
    lazy: () => import('@/features/phrasal/phrasal.route'),
    handle: { titleKey: 'nav.phrasal', icon: Puzzle } satisfies RouteHandle,
  },
  {
    path: 'journal',
    lazy: () => import('@/features/journal/journal.route'),
    handle: { titleKey: 'nav.journal', icon: NotebookPen } satisfies RouteHandle,
  },
  {
    path: 'cheats',
    lazy: () => import('@/features/cheats/cheats.route'),
    handle: { titleKey: 'nav.cheats', icon: FileText } satisfies RouteHandle,
  },
  {
    path: 'errors',
    lazy: () => import('@/features/errors/errors.route'),
    handle: { titleKey: 'nav.errors', icon: TriangleAlert } satisfies RouteHandle,
  },
  {
    path: 'passport',
    lazy: () => import('@/features/passport/passport.route'),
    handle: { titleKey: 'nav.passport', icon: Stamp } satisfies RouteHandle,
  },
  {
    path: 'passport/certificate/:level',
    lazy: () => import('@/features/passport/certificate.route'),
    handle: { titleKey: 'nav.passport', icon: Stamp } satisfies RouteHandle,
  },
  {
    path: 'stats',
    lazy: () => import('@/features/stats/stats.route'),
    handle: { titleKey: 'nav.stats', icon: ChartNoAxesColumn } satisfies RouteHandle,
  },
  {
    path: 'settings/:section?',
    lazy: () => import('@/features/settings/settings.route'),
    handle: { titleKey: 'nav.settings', icon: Settings } satisfies RouteHandle,
  },
  {
    path: 'help',
    lazy: () => import('@/features/help/help.route'),
    handle: { titleKey: 'nav.help', icon: CircleHelp } satisfies RouteHandle,
  },
  {
    path: 'credits',
    lazy: () => import('@/features/credits/credits.route'),
    handle: { titleKey: 'nav.credits', icon: Scale } satisfies RouteHandle,
  },
  {
    path: '*',
    lazy: () => import('@/features/errors/not-found.route'),
    handle: { titleKey: 'notFound.title' } satisfies RouteHandle,
  },
];

const focusRoutes: RouteObject[] = [
  {
    path: 'learn/:lessonId',
    lazy: () => import('@/features/lesson/lesson.route'),
    handle: { titleKey: 'nav.lesson', layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'review',
    lazy: () => import('@/features/review/review.route'),
    handle: { titleKey: 'nav.review', icon: Layers, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'fixit/:tag',
    lazy: () => import('@/features/errors/fixit.route'),
    handle: { titleKey: 'nav.errors', icon: TriangleAlert, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'games/:gameId',
    lazy: () => import('@/features/games/game.route'),
    handle: { titleKey: 'nav.game', icon: Gamepad2, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'practice/lexicon',
    lazy: () => import('@/features/lexicon/practice.route'),
    handle: { titleKey: 'nav.lexicon', icon: Library, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'practice/verbs',
    lazy: () => import('@/features/verbs/verbs-practice.route'),
    handle: { titleKey: 'nav.verbs', icon: Shuffle, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'practice/phrasal',
    lazy: () => import('@/features/phrasal/phrasal-practice.route'),
    handle: { titleKey: 'nav.phrasal', icon: Puzzle, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'practice/tools/:section',
    lazy: () => import('@/features/toolkits/toolkit-practice.route'),
    handle: { titleKey: 'nav.toolkit', icon: Briefcase, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'practice/:lab/:tool',
    lazy: () => import('@/features/labs/practice.route'),
    handle: { titleKey: 'nav.explore', layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'checkpoint/:level',
    lazy: () => import('@/features/checkpoint/checkpoint.route'),
    handle: { titleKey: 'nav.checkpoint', icon: Flag, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'welcome/*',
    lazy: () => import('@/features/onboarding/welcome.route'),
    handle: { titleKey: 'nav.welcome', icon: Target, layout: 'focus' } satisfies RouteHandle,
  },
  {
    path: 'level-check/*',
    lazy: () => import('@/features/onboarding/level-check.route'),
    handle: { titleKey: 'onb.check.title', icon: Target, layout: 'focus' } satisfies RouteHandle,
  },
];

const devRoutes: RouteObject[] = [
  {
    path: 'dev/ui',
    lazy: () => import('@/features/dev/gallery.route'),
    handle: { titleKey: 'nav.components' } satisfies RouteHandle,
  },
  {
    path: 'dev/content',
    lazy: () => import('@/features/dev/content.route'),
    handle: { titleKey: 'nav.content' } satisfies RouteHandle,
  },
  {
    path: 'dev/crash',
    lazy: () => import('@/features/dev/crash.route'),
    handle: { titleKey: 'nav.components' } satisfies RouteHandle,
  },
  {
    path: 'dev/focus',
    lazy: () => import('@/features/dev/focus-demo.route'),
    handle: { titleKey: 'nav.lesson', layout: 'focus' } satisfies RouteHandle,
  },
];

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    ErrorBoundary: RouteError,
    children: [
      { index: true, loader: () => redirect('/today') },
      { element: <AppLayout />, children: appRoutes },
      { element: <Outlet />, children: [...focusRoutes, ...(DEV_TOOLS ? devRoutes : [])] },
    ],
  },
];
