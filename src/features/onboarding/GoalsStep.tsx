import '@/i18n/dict/onboarding';
import { Chip } from '@/components/ui/Chip';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { GOALS, INTERESTS, type Draft } from './onboarding-data';

interface StepProps {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
}

interface ChipsProps<T> {
  value: readonly T[];
  onChange: (next: T[]) => void;
  className?: string;
  disabled?: boolean;
}

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
}

export function GoalChips({ value, onChange, className, disabled }: ChipsProps<string>) {
  const t = useT();
  return GOALS.map((goal) => (
    <Chip
      key={goal}
      {...(className ? { className } : {})}
      {...(disabled ? { disabled } : {})}
      selected={value.includes(goal)}
      onClick={() => {
        onChange(toggle(value, goal));
      }}
    >
      {t(`onb.goals.${goal}` satisfies DictKey)}
    </Chip>
  ));
}

export function InterestChips({
  value,
  onChange,
  className,
  disabled,
}: ChipsProps<(typeof INTERESTS)[number]>) {
  const t = useT();
  return INTERESTS.map((interest) => (
    <Chip
      key={interest}
      {...(className ? { className } : {})}
      {...(disabled ? { disabled } : {})}
      selected={value.includes(interest)}
      onClick={() => {
        onChange(toggle(value, interest));
      }}
    >
      {t(`onb.interests.${interest}` satisfies DictKey)}
    </Chip>
  ));
}

export function WhyStep({ draft, onChange }: StepProps) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <p className="measure text-read text-ink-2">{t('onb.goals.hint')}</p>
      <div role="group" aria-label={t('onb.goals.title')} className="flex flex-wrap gap-2">
        <GoalChips
          className="min-h-11"
          value={draft.goals}
          onChange={(goals) => {
            onChange({ goals });
          }}
        />
      </div>
    </div>
  );
}

export function InterestsStep({ draft, onChange }: StepProps) {
  const t = useT();
  return (
    <div role="group" aria-label={t('onb.interests.title')} className="flex flex-wrap gap-2">
      <InterestChips
        className="min-h-11"
        value={draft.interests}
        onChange={(interests) => {
          onChange({ interests });
        }}
      />
    </div>
  );
}
