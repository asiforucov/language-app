import '@/i18n/dict/settings';
import { Cpu, Speaker, Volume2 } from 'lucide-react';
import { useUiStore, ACCENTS } from '@/app/ui-store';
import { useAudio } from '@/audio/context';
import { useHqStore } from '@/audio/hq/hq-store';
import { ACCENT_SAMPLE } from '@/audio/clip-texts';
import { Button } from '@/components/ui/Button';
import { RadioCards } from '@/components/ui/RadioCards';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SwitchField } from '@/components/ui/Switch';
import { useSettingsStore, type SettingsValues } from '@/data/settings';
import { useT } from '@/i18n/use-t';
import { HqVoiceBlock } from './HqVoiceBlock';
import { SectionList, SettingRow } from './SettingRow';
import { useSaveSetting, withCurrent } from './use-save-setting';

const SPEEDS = [0.75, 1, 1.25];
const SOURCES: SettingsValues['audioSource'][] = ['packs', 'system', 'hq'];

function speedLabel(value: number): string {
  return `${String(value).replace('.', ',')}x`;
}

export function SoundSection() {
  const t = useT();
  const hqReady = useHqStore((state) => state.status === 'ready');
  const audio = useAudio();
  const values = useSettingsStore((state) => state.values);
  const accent = useUiStore((state) => state.accent);
  const sound = useUiStore((state) => state.sound);
  const update = useUiStore((state) => state.update);
  const save = useSaveSetting();
  return (
    <SectionList>
      <SettingRow id="accent" label={t('settings.accent')} hint={t('settings.accent.hint')}>
        <SegmentedControl
          aria-label={t('settings.accent')}
          fullWidth
          value={accent}
          onValueChange={(value) => {
            const next = ACCENTS.find((entry) => entry === value);
            if (next) update({ accent: next });
          }}
          options={[
            { value: 'us', label: t('settings.accent.us') },
            { value: 'uk', label: t('settings.accent.uk') },
          ]}
        />
      </SettingRow>
      <div className="flex flex-col gap-3 py-4">
        <div className="flex flex-col gap-0.5">
          <p id="source-label" className="text-body font-medium text-ink">
            {t('settings.source')}
          </p>
        </div>
        <RadioCards
          aria-labelledby="source-label"
          value={values.audioSource === 'hq' && !hqReady ? 'packs' : values.audioSource}
          onValueChange={(value) => {
            const next = SOURCES.find((entry) => entry === value);
            if (next) save('audioSource', next);
          }}
          options={[
            {
              value: 'packs',
              label: t('settings.source.packs'),
              description: t('settings.source.packs.hint'),
              icon: <Volume2 size={20} aria-hidden="true" />,
            },
            {
              value: 'system',
              label: t('settings.source.system'),
              description: t('settings.source.system.hint'),
              icon: <Speaker size={20} aria-hidden="true" />,
            },
            {
              value: 'hq',
              label: t('settings.source.hq'),
              description: t('settings.source.hq.hint'),
              icon: <Cpu size={20} aria-hidden="true" />,
              disabled: !hqReady,
            },
          ]}
        />
        <div>
          <Button
            variant="secondary"
            size="sm"
            icon={<Volume2 size={16} aria-hidden="true" />}
            onClick={() => {
              audio.play({ text: ACCENT_SAMPLE, accent, speed: 1 }).catch(() => undefined);
            }}
          >
            {t('settings.testVoice')}
          </Button>
        </div>
      </div>
      <HqVoiceBlock />
      <SettingRow id="speed" label={t('settings.speed')} hint={t('settings.speed.hint')}>
        <SegmentedControl
          aria-label={t('settings.speed')}
          fullWidth
          value={String(values.playbackSpeed)}
          onValueChange={(value) => {
            save('playbackSpeed', Number(value));
          }}
          options={withCurrent(SPEEDS, values.playbackSpeed).map((speed) => ({
            value: String(speed),
            label: speedLabel(speed),
          }))}
        />
      </SettingRow>
      <SwitchField
        label={t('settings.sfx')}
        hint={t('settings.sfx.hint')}
        checked={sound}
        onCheckedChange={(checked) => {
          update({ sound: checked });
        }}
        className="py-4"
      />
    </SectionList>
  );
}
