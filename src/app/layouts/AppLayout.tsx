import { Outlet } from 'react-router';
import { useReminder } from '@/features/reminders/useReminder';
import { useUpdateToast } from '@/pwa/useUpdateToast';
import { useLayoutMode } from '../layout-mode';
import { BottomTabs } from './BottomTabs';
import { Rail } from './Rail';
import { SkipLink } from './SkipLink';
import { TopBar } from './TopBar';

export function AppLayout() {
  useLayoutMode('app');
  useReminder();
  useUpdateToast();
  return (
    <div className="min-h-dvh lg:flex">
      <SkipLink />
      <Rail />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-(--content-max) flex-1 px-4 pt-4 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+1.5rem)] outline-none md:px-8 lg:pt-6 lg:pb-12"
        >
          <Outlet />
        </main>
      </div>
      <BottomTabs />
    </div>
  );
}
