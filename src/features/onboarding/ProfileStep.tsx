import '@/i18n/dict/onboarding';
import { Volume2 } from 'lucide-react';
import { useUiStore } from '@/app/ui-store';
import { useAudio } from '@/audio/context';
import type { Accent } from '@/audio/types';
import { IconButton } from '@/components/ui/IconButton';
import { Field, Input } from '@/components/ui/Field';
import { RadioCards } from '@/components/ui/RadioCards';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { MINUTE_CHOICES, type Draft } from './onboarding-data';

const SAMPLE = 'Hello, my name is Kamran.';
const GOAL_HINT: Record<(typeof MINUTE_CHOICES)[number], DictKey> = {
  30: 'onb.profile.goal30',
  45: 'onb.profile.goal45',
  60: 'onb.profile.goal60',
  90: 'onb.profile.goal90',
};

interface StepProps {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
}

export function NameStep({ draft, onChange }: StepProps) {
  const t = useT();
  return (
    <Field label={t('onb.profile.name')} hint={t('onb.profile.nameHint')}>
      {(control) => (
        <Input
          {...control}
          value={draft.name}
          maxLength={40}
          autoComplete="given-name"
          onChange={(event) => {
            onChange({ name: event.target.value });
          }}
        />
      )}
    </Field>
  );
}

export function AccentStep({ draft, onChange }: StepProps) {
  const t = useT();
  const audio = useAudio();
  const sound = useUiStore((state) => state.sound);
  const accents: { value: Accent; label: string }[] = [
    { value: 'us', label: t('onb.profile.us') },
    { value: 'uk', label: t('onb.profile.uk') },
  ];
  return (
    <div className="flex flex-col gap-4">
      <p className="measure text-read text-ink-2">{t('onb.profile.accentHint')}</p>
      <RadioCards
        aria-label={t('onb.profile.accent')}
        value={draft.accent}
        className="[grid-template-columns:minmax(0,1fr)]"
        onValueChange={(value) => {
          const accent: Accent = value === 'uk' ? 'uk' : 'us';
          onChange({ accent });
          useUiStore.getState().update({ accent });
        }}
        options={accents.map((accent) => ({
          value: accent.value,
          label: accent.label,
          ...(sound
            ? {
                action: (
                  <IconButton
                    label={t('onb.profile.sampleOf', { accent: accent.label })}
                    icon={Volume2}
                    variant="secondary"
                    onClick={() => {
                      void audio.play({ text: SAMPLE, accent: accent.value, speed: 1 });
                    }}
                  />
                ),
              }
            : {}),
        }))}
      />
    </div>
  );
}

export function GoalStep({ draft, onChange }: StepProps) {
  const t = useT();
  return (
    <div className="flex flex-col gap-8">
      <p className="measure text-read text-ink-2">{t('onb.profile.goalHint')}</p>
      <RadioCards
        aria-label={t('onb.goal.title')}
        value={String(draft.dailyMinutes)}
        className="[grid-template-columns:minmax(0,1fr)]"
        onValueChange={(value) => {
          onChange({ dailyMinutes: Number(value) });
        }}
        options={MINUTE_CHOICES.map((minutes) => ({
          value: String(minutes),
          label: t('onb.profile.minutes', { minutes }),
          description: t(GOAL_HINT[minutes]),
        }))}
      />
      <Field label={t('onb.profile.time')} hint={t('onb.profile.timeHint')}>
        {(control) => (
          <Input
            {...control}
            type="time"
            value={draft.studyTime}
            className="max-w-48"
            onChange={(event) => {
              onChange({ studyTime: event.target.value });
            }}
          />
        )}
      </Field>
    </div>
  );
}
