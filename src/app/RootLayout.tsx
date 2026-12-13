import { useEffect, useRef } from 'react';
import { Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router';
import { Toaster } from '@/components/ui/Toast';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { CommandPalette } from '@/features/search/CommandPalette';
import { useT } from '@/i18n/use-t';
import { hasTitleKey } from './route-handle';
import { ShortcutHost } from './shortcuts';
import { NavShortcuts } from './NavShortcuts';

function RouteEffects() {
  const t = useT();
  const matches = useMatches();
  const { pathname } = useLocation();
  const first = useRef(true);
  const titleKey = [...matches]
    .reverse()
    .map((match) => match.handle)
    .find(hasTitleKey)?.titleKey;
  const title = titleKey ? t(titleKey) : '';

  useEffect(() => {
    document.title = title ? `${title} | NarEnglish` : 'NarEnglish';
  }, [title]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}

export function RootLayout() {
  return (
    <TooltipProvider>
      <Outlet />
      <ShortcutHost />
      <NavShortcuts />
      <CommandPalette />
      <Toaster />
      <RouteEffects />
      <ScrollRestoration />
    </TooltipProvider>
  );
}
