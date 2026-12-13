import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { NarMark } from '@/components/brand/NarMark';
import { Badge } from '@/components/ui/Badge';
import { IconButton } from '@/components/ui/IconButton';
import { Tooltip } from '@/components/ui/Tooltip';
import { Msg } from '@/i18n/Msg';
import { useResolved, useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { dueBadge, useShellStore } from '../shell-store';
import { isActivePath, RAIL_MAIN, RAIL_MORE, type NavItem } from '../nav';
import { useUiStore } from '../ui-store';

function RailLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const { pathname } = useLocation();
  const resolve = useResolved();
  const t = useT();
  const dueCount = useShellStore((state) => state.dueCount);
  const active = isActivePath(item, pathname);
  const Icon = item.icon;
  const showBadge = item.badge === 'due' && dueCount > 0;
  const label = resolve(item.label).text;
  const link = (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        'relative flex min-h-11 items-center gap-3 rounded-s px-3 py-1.5 text-body text-ink-2 transition-colors fast hover:bg-mist hover:text-ink aria-[current=page]:bg-indigo-soft aria-[current=page]:font-medium aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-2 aria-[current=page]:before:left-0 aria-[current=page]:before:w-1 aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-indigo',
        collapsed && 'justify-center px-0',
      )}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
      {collapsed ? null : (
        <>
          <span className="min-w-0 flex-1">
            <Msg k={item.label} />
          </span>
          {showBadge ? (
            <Badge tone="solid" numeric aria-label={t('shell.reviewBadge', { count: dueCount })}>
              {dueBadge(dueCount)}
            </Badge>
          ) : null}
        </>
      )}
      {collapsed && showBadge ? (
        <span aria-hidden="true" className="absolute top-2 right-3 size-2 rounded-full bg-indigo" />
      ) : null}
    </Link>
  );
  return collapsed ? (
    <Tooltip content={label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

export function Rail() {
  const t = useT();
  const collapsed = useUiStore((state) => state.railCollapsed);
  const update = useUiStore((state) => state.update);
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-paper transition-[width] slow lg:flex print:hidden',
        collapsed ? 'w-(--rail-w-collapsed)' : 'w-(--rail-w)',
      )}
    >
      <Link
        to="/today"
        aria-label="NarEnglish"
        className={cn(
          'flex h-(--topbar-h) shrink-0 items-center gap-3 px-5 text-ink',
          collapsed && 'justify-center px-0',
        )}
      >
        <NarMark size={30} />
        {collapsed ? null : (
          <span className="font-display text-title-s font-semibold">NarEnglish</span>
        )}
      </Link>
      <nav
        aria-label={t('shell.mainNav')}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-3"
      >
        <ul className="flex flex-col gap-0.5">
          {RAIL_MAIN.map((item) => (
            <li key={item.id}>
              <RailLink item={item} collapsed={collapsed} />
            </li>
          ))}
        </ul>
        <hr className="my-3 border-line" />
        <ul className="flex flex-col gap-0.5">
          {RAIL_MORE.map((item) => (
            <li key={item.id}>
              <RailLink item={item} collapsed={collapsed} />
            </li>
          ))}
        </ul>
      </nav>
      <div className={cn('flex p-3', collapsed ? 'justify-center' : 'justify-end')}>
        <IconButton
          label={collapsed ? t('shell.menuExpand') : t('shell.menuCollapse')}
          icon={collapsed ? PanelLeftOpen : PanelLeftClose}
          tooltipSide="right"
          onClick={() => {
            update({ railCollapsed: !collapsed });
          }}
        />
      </div>
    </aside>
  );
}
