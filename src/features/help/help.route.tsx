import '@/i18n/dict/help';
import {
  BookOpenCheck,
  ChevronDown,
  Keyboard,
  Layers,
  ListChecks,
  Sparkles,
  Stamp,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { useShortcutStore } from '@/app/shortcuts';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { ReviewCurve } from './ReviewCurve';

interface Step {
  icon: LucideIcon;
  title: DictKey;
  body: DictKey;
}

const STEPS: readonly Step[] = [
  { icon: ListChecks, title: 'help.how.mission.title', body: 'help.how.mission.body' },
  { icon: BookOpenCheck, title: 'help.how.lesson.title', body: 'help.how.lesson.body' },
  { icon: Layers, title: 'help.how.review.title', body: 'help.how.review.body' },
  { icon: Sparkles, title: 'help.how.skills.title', body: 'help.how.skills.body' },
  { icon: Stamp, title: 'help.how.levels.title', body: 'help.how.levels.body' },
];

const FAQ: readonly { q: DictKey; a: DictKey }[] = [
  { q: 'help.faq.goal.q', a: 'help.faq.goal.a' },
  { q: 'help.faq.miss.q', a: 'help.faq.miss.a' },
  { q: 'help.faq.reviews.q', a: 'help.faq.reviews.a' },
  { q: 'help.faq.audio.q', a: 'help.faq.audio.a' },
  { q: 'help.faq.data.q', a: 'help.faq.data.a' },
  { q: 'help.faq.move.q', a: 'help.faq.move.a' },
  { q: 'help.faq.offline.q', a: 'help.faq.offline.a' },
  { q: 'help.faq.mic.q', a: 'help.faq.mic.a' },
  { q: 'help.faq.numbers.q', a: 'help.faq.numbers.a' },
  { q: 'help.faq.accent.q', a: 'help.faq.accent.a' },
  { q: 'help.faq.mistakes.q', a: 'help.faq.mistakes.a' },
  { q: 'help.faq.language.q', a: 'help.faq.language.a' },
];

export function Component() {
  const t = useT();
  const openShortcuts = useShortcutStore((state) => state.setHelpOpen);
  return (
    <>
      <PageHeader title={t('nav.help')} description={t('help.lead')} />
      <div className="flex max-w-3xl flex-col gap-10">
        <section aria-labelledby="help-how" className="flex flex-col gap-4">
          <h2 id="help-how" className="font-display text-title-s font-semibold text-ink">
            {t('help.how.title')}
          </h2>
          <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
            {STEPS.map((step) => {
              const Icon = step.icon;
              const wide = step.title === 'help.how.review.title';
              return (
                <li key={step.title} className={wide ? 'md:col-span-2' : undefined}>
                  <Panel
                    padding="md"
                    className={
                      wide
                        ? 'grid h-full gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-center'
                        : 'flex h-full flex-col gap-2'
                    }
                  >
                    <div className="flex flex-col gap-2">
                      <span
                        aria-hidden="true"
                        className="grid size-9 place-items-center rounded-s bg-indigo-soft text-indigo"
                      >
                        <Icon size={20} strokeWidth={1.75} />
                      </span>
                      <h3 className="text-body font-medium text-ink">{t(step.title)}</h3>
                      <p lang="az" className="text-small text-ink-2">
                        {t(step.body)}
                      </p>
                    </div>
                    {wide ? <ReviewCurve /> : null}
                  </Panel>
                </li>
              );
            })}
          </ol>
        </section>
        <section aria-labelledby="help-faq" className="flex flex-col gap-3">
          <h2 id="help-faq" className="font-display text-title-s font-semibold text-ink">
            {t('help.faq.title')}
          </h2>
          <div className="flex flex-col gap-2">
            {FAQ.map((item) => (
              <details
                key={item.q}
                className="group rounded-m border border-line bg-paper px-4 open:bg-mist"
              >
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-body font-medium text-ink [&::-webkit-details-marker]:hidden">
                  <span lang="az">{t(item.q)}</span>
                  <ChevronDown
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="shrink-0 text-ink-3 transition-transform fast group-open:rotate-180"
                  />
                </summary>
                <p lang="az" className="measure pb-4 text-read text-ink-2">
                  {t(item.a)}
                </p>
              </details>
            ))}
          </div>
        </section>
        <section aria-labelledby="help-keys" className="flex flex-col gap-3">
          <h2 id="help-keys" className="font-display text-title-s font-semibold text-ink">
            {t('help.shortcuts.title')}
          </h2>
          <p lang="az" className="measure text-read text-ink-2">
            {t('help.shortcuts.body')}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              icon={<Keyboard size={18} aria-hidden="true" />}
              onClick={() => {
                openShortcuts(true);
              }}
            >
              {t('help.shortcuts.open')}
            </Button>
            <Button asChild variant="tertiary">
              <Link to="/settings">{t('help.more.settings')}</Link>
            </Button>
            <Button asChild variant="tertiary">
              <Link to="/credits">{t('help.more.credits')}</Link>
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
