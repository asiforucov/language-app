import '@/i18n/dict/settings';
import { CircleHelp, Keyboard, Scale } from 'lucide-react';
import { Link } from 'react-router';
import { useShortcutStore } from '@/app/shortcuts';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/use-t';
import { SectionList, SettingRow } from './SettingRow';

export function AboutSection() {
  const t = useT();
  const openShortcuts = useShortcutStore((state) => state.setHelpOpen);
  return (
    <SectionList>
      <SettingRow id="version" label={t('settings.about.version')}>
        <p className="tabular text-body text-ink md:text-right">{__APP_VERSION__}</p>
      </SettingRow>
      <div className="flex flex-col gap-1.5 py-4">
        <h3 className="text-body font-medium text-ink">{t('settings.about.privacy')}</h3>
        <p lang="az" className="measure text-small text-ink-2">
          {t('settings.about.privacy.body')}
        </p>
      </div>
      <div className="flex flex-wrap gap-3 py-4">
        <Button
          variant="secondary"
          icon={<Keyboard size={18} aria-hidden="true" />}
          onClick={() => {
            openShortcuts(true);
          }}
        >
          {t('settings.about.shortcuts')}
        </Button>
        <Button asChild variant="secondary" icon={<CircleHelp size={18} aria-hidden="true" />}>
          <Link to="/help">{t('settings.about.help')}</Link>
        </Button>
        <Button asChild variant="secondary" icon={<Scale size={18} aria-hidden="true" />}>
          <Link to="/credits">{t('settings.about.credits')}</Link>
        </Button>
      </div>
    </SectionList>
  );
}
