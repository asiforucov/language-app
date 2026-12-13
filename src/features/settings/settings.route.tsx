import '@/i18n/dict/settings';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  Database,
  GraduationCap,
  Info,
  Palette,
  Volume2,
  type LucideIcon,
} from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Panel } from '@/components/ui/Panel';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { OfflineSection } from '../offline/OfflineSection';
import { AboutSection } from './AboutSection';
import { DataSection } from './DataSection';
import { LearningSection } from './LearningSection';
import { LookSection } from './LookSection';
import { RemindersSection } from './RemindersSection';
import { SoundSection } from './SoundSection';

export const SECTIONS = [
  'learning',
  'sound',
  'look',
  'reminders',
  'data',
  'offline',
  'about',
] as const;

export type SectionId = (typeof SECTIONS)[number];

const ICONS: Record<SectionId, LucideIcon> = {
  learning: GraduationCap,
  sound: Volume2,
  look: Palette,
  reminders: Bell,
  data: Database,
  offline: CloudDownload,
  about: Info,
};

const LABELS: Record<SectionId, DictKey> = {
  learning: 'settings.section.learning',
  sound: 'settings.section.sound',
  look: 'settings.section.look',
  reminders: 'settings.section.reminders',
  data: 'settings.section.data',
  offline: 'settings.section.offline',
  about: 'settings.section.about',
};

const DESCRIPTIONS: Record<SectionId, DictKey> = {
  learning: 'settings.desc.learning',
  sound: 'settings.desc.sound',
  look: 'settings.desc.look',
  reminders: 'settings.desc.reminders',
  data: 'settings.desc.data',
  offline: 'settings.desc.offline',
  about: 'settings.desc.about',
};

function SectionBody({ id }: { id: SectionId }) {
  switch (id) {
    case 'learning':
      return <LearningSection />;
    case 'sound':
      return <SoundSection />;
    case 'look':
      return <LookSection />;
    case 'reminders':
      return <RemindersSection />;
    case 'data':
      return <DataSection />;
    case 'offline':
      return <OfflineSection />;
    case 'about':
      return <AboutSection />;
  }
}

export function Component() {
  const t = useT();
  const { section } = useParams();
  const current = SECTIONS.find((entry) => entry === section);
  if (section !== undefined && current === undefined) return <Navigate to="/settings" replace />;
  const shown: SectionId = current ?? 'learning';
  return (
    <>
      <PageHeader title={t('nav.settings')} className={current ? 'pb-3 lg:pb-6' : undefined} />
      <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-10">
        <nav
          aria-label={t('settings.nav')}
          className={cn(current ? 'hidden lg:block' : 'block', 'lg:sticky lg:top-(--topbar-h)')}
        >
          <Panel padding="none" className="overflow-hidden lg:border-0 lg:bg-transparent">
            <ul className="m-0 flex list-none flex-col p-0 lg:gap-0.5">
              {SECTIONS.map((id) => {
                const Icon = ICONS[id];
                const active = id === shown;
                return (
                  <li key={id} className="border-b border-line last:border-b-0 lg:border-0">
                    <Link
                      to={`/settings/${id}`}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex min-h-14 items-center gap-3 px-4 py-3 transition-colors fast lg:min-h-11 lg:rounded-s lg:px-3 lg:py-2',
                        active
                          ? 'lg:bg-indigo-soft lg:font-medium lg:text-ink'
                          : 'hover:bg-mist lg:text-ink-2 lg:hover:text-ink',
                      )}
                    >
                      <Icon
                        size={22}
                        strokeWidth={1.5}
                        aria-hidden="true"
                        className="shrink-0 text-ink-2"
                      />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-body font-medium text-ink lg:font-normal">
                          {t(LABELS[id])}
                        </span>
                        <span className="text-small text-ink-2 lg:hidden">
                          {t(DESCRIPTIONS[id])}
                        </span>
                      </span>
                      <ChevronRight
                        size={20}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="shrink-0 text-ink-3 lg:hidden"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </nav>
        <section
          aria-labelledby="settings-section"
          className={cn(current ? 'block' : 'hidden lg:block', 'min-w-0')}
        >
          <Link
            to="/settings"
            className="mb-3 inline-flex min-h-11 items-center gap-1 text-small font-medium text-indigo lg:hidden"
          >
            <ChevronLeft size={18} aria-hidden="true" />
            {t('settings.back')}
          </Link>
          <h2 id="settings-section" className="font-display text-title font-semibold text-ink">
            {t(LABELS[shown])}
          </h2>
          <Panel padding="md" className="mt-3">
            <SectionBody key={shown} id={shown} />
          </Panel>
        </section>
      </div>
    </>
  );
}
