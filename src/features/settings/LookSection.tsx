import '@/i18n/dict/settings';
import { TEXT_SIZES, THEME_PREFS, useUiStore } from '@/app/ui-store';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SwitchField } from '@/components/ui/Switch';
import type { LangPref } from '@/i18n/types';
import { useT } from '@/i18n/use-t';
import { SectionList, SettingRow } from './SettingRow';

const LANGS: readonly LangPref[] = ['auto', 'az', 'en'];

export function LookSection() {
  const t = useT();
  const theme = useUiStore((state) => state.theme);
  const size = useUiStore((state) => state.size);
  const uiLang = useUiStore((state) => state.uiLang);
  const calm = useUiStore((state) => state.calm);
  const quiet = useUiStore((state) => state.quiet);
  const update = useUiStore((state) => state.update);
  return (
    <SectionList>
      <SettingRow id="theme" label={t('theme.title')}>
        <SegmentedControl
          aria-label={t('theme.title')}
          fullWidth
          value={theme}
          onValueChange={(value) => {
            const next = THEME_PREFS.find((entry) => entry === value);
            if (next) update({ theme: next });
          }}
          options={[
            { value: 'system', label: t('theme.system') },
            { value: 'light', label: t('theme.light') },
            { value: 'dark', label: t('theme.dark') },
          ]}
        />
      </SettingRow>
      <SettingRow id="size" label={t('size.title')}>
        <SegmentedControl
          aria-label={t('size.title')}
          fullWidth
          value={size}
          onValueChange={(value) => {
            const next = TEXT_SIZES.find((entry) => entry === value);
            if (next) update({ size: next });
          }}
          options={[
            { value: 's', label: t('size.s') },
            { value: 'm', label: t('size.m') },
            { value: 'l', label: t('size.l') },
            { value: 'xl', label: t('size.xl') },
          ]}
        />
      </SettingRow>
      <SettingRow id="lang" label={t('uiLang.title')}>
        <SegmentedControl
          aria-label={t('uiLang.title')}
          fullWidth
          value={uiLang}
          onValueChange={(value) => {
            const next = LANGS.find((entry) => entry === value);
            if (next) update({ uiLang: next });
          }}
          options={[
            { value: 'auto', label: t('uiLang.auto') },
            { value: 'az', label: t('uiLang.az') },
            { value: 'en', label: t('uiLang.en') },
          ]}
        />
      </SettingRow>
      <SwitchField
        label={t('calm.title')}
        hint={t('calm.description')}
        checked={calm}
        onCheckedChange={(checked) => {
          update({ calm: checked });
        }}
        className="py-4"
      />
      <SwitchField
        label={t('settings.quiet')}
        hint={t('settings.quiet.hint')}
        checked={quiet}
        onCheckedChange={(checked) => {
          update({ quiet: checked });
        }}
        className="py-4"
      />
    </SectionList>
  );
}
