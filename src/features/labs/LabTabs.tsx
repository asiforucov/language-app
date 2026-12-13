import { NavLink } from 'react-router';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';

const TABS: readonly { to: string; label: DictKey }[] = [
  { to: '/lab/listen', label: 'nav.listen' },
  { to: '/lab/pronounce', label: 'nav.pronounce' },
  { to: '/lab/speak', label: 'nav.speak' },
  { to: '/lab/read', label: 'nav.read' },
  { to: '/lab/write', label: 'nav.write' },
];

export function LabTabs() {
  const t = useT();
  return (
    <nav aria-label={t('nav.lab')} className="mb-6 max-w-3xl">
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {TABS.map((tab) => (
          <li key={tab.to}>
            <NavLink
              to={tab.to}
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-11 items-center rounded-full border px-4 text-body font-medium transition-colors fast',
                  isActive
                    ? 'border-indigo bg-indigo-soft text-indigo'
                    : 'border-line-strong bg-paper text-ink-2 hover:bg-mist hover:text-ink',
                )
              }
            >
              {t(tab.label)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
