import '@/i18n/dict/onboarding';
import { Check } from 'lucide-react';
import { Panel } from '@/components/ui/Panel';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';

const DAY: readonly DictKey[] = [
  'onb.welcome.review',
  'onb.welcome.lesson',
  'onb.welcome.input',
  'onb.welcome.use',
];

export function WelcomeStep() {
  const t = useT();
  return (
    <div className="flex flex-col gap-6">
      <p className="measure text-read text-ink-2">{t('onb.welcome.lead')}</p>
      <Panel variant="muted" padding="md">
        <p lang="az" className="measure text-read font-medium text-ink">
          {t('onb.welcome.free')}
        </p>
      </Panel>
      <Panel variant="plain" padding="md" className="flex flex-col gap-3">
        <h2 className="text-small font-medium text-ink-2">{t('onb.welcome.day')}</h2>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {DAY.map((key) => (
            <li key={key} className="flex items-start gap-3 text-read text-ink">
              <Check
                size={20}
                strokeWidth={2.5}
                aria-hidden="true"
                className="mt-1 shrink-0 text-leaf"
              />
              <span lang="az">{t(key)}</span>
            </li>
          ))}
        </ul>
      </Panel>
      <p className="text-small text-ink-2">{t('onb.welcome.local')}</p>
    </div>
  );
}
