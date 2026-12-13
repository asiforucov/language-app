import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import type { NavItem } from '@/app/nav';
import { Msg } from '@/i18n/Msg';
import { useT } from '@/i18n/use-t';

interface NavRowProps {
  item: NavItem;
}

export function NavRow({ item }: NavRowProps) {
  const t = useT();
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className="flex min-h-16 items-center gap-4 px-4 py-3 transition-colors fast hover:bg-mist active:bg-line"
    >
      <Icon size={24} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-2" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body font-medium text-ink">
          <Msg k={item.label} />
        </span>
        {item.description ? (
          <span className="text-small text-ink-2">{t(item.description)}</span>
        ) : null}
      </span>
      <ChevronRight
        size={20}
        strokeWidth={1.75}
        aria-hidden="true"
        className="shrink-0 text-ink-3"
      />
    </Link>
  );
}
