import { Link, useLocation } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Msg } from '@/i18n/Msg';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { dueBadge, useShellStore } from '../shell-store';
import { isActivePath, TABS } from '../nav';

export function BottomTabs() {
  const t = useT();
  const { pathname } = useLocation();
  const dueCount = useShellStore((state) => state.dueCount);
  return (
    <nav
      aria-label={t('shell.tabBar')}
      className="fixed inset-x-0 bottom-0 z-(--z-nav) border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map((tab) => {
          const active = isActivePath(tab, pathname);
          const Icon = tab.icon;
          const showBadge = tab.badge === 'due' && dueCount > 0;
          return (
            <li key={tab.id}>
              <Link
                to={tab.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative flex h-(--tabbar-h) min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-caption text-ink-2 transition-colors fast aria-[current=page]:font-medium aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:top-0 aria-[current=page]:before:h-0.5 aria-[current=page]:before:w-10 aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-indigo',
                )}
              >
                <span className="relative">
                  <Icon
                    size={22}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="group-aria-[current=page]:text-indigo"
                  />
                  {showBadge ? (
                    <Badge
                      tone="solid"
                      numeric
                      className="absolute -top-2 left-3 min-w-5 px-1"
                      aria-label={t('shell.reviewBadge', { count: dueCount })}
                    >
                      {dueBadge(dueCount)}
                    </Badge>
                  ) : null}
                </span>
                <span className="max-w-full text-center leading-tight">
                  <Msg k={tab.label} secondaryClassName="hidden" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
