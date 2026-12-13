import '@/i18n/dict/onboarding';
import { RadioCards } from '@/components/ui/RadioCards';
import { useT } from '@/i18n/use-t';

export type StartMode = 'zero' | 'test';

interface LevelStepProps {
  mode: StartMode;
  onChange: (mode: StartMode) => void;
}

export function LevelStep({ mode, onChange }: LevelStepProps) {
  const t = useT();
  return (
    <div className="flex flex-col gap-6">
      <RadioCards
        aria-label={t('onb.level.choose')}
        value={mode}
        onValueChange={(value) => {
          onChange(value === 'test' ? 'test' : 'zero');
        }}
        className="[grid-template-columns:minmax(0,1fr)]"
        options={[
          {
            value: 'zero',
            label: t('onb.level.zero'),
            description: t('onb.level.zeroHint'),
          },
          {
            value: 'test',
            label: t('onb.level.test'),
            description: t('onb.level.testHint'),
          },
        ]}
      />
      <p lang="az" className="text-small text-ink-2">
        {t('onb.level.later')}
      </p>
    </div>
  );
}
