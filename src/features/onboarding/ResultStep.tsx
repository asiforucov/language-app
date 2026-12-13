import '@/i18n/dict/onboarding';
import type { ReactNode } from 'react';
import { Field } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { Select } from '@/components/ui/Select';
import type { PlacementResult } from '@/engine/placement';
import { useT } from '@/i18n/use-t';

export interface UnitOption {
  id: string;
  level: string;
  titleAz: string;
}

interface ResultStepProps {
  result: PlacementResult;
  units: readonly UnitOption[];
  unitId: string;
  exact: boolean;
  onChangeUnit: (unitId: string) => void;
  selectLabel?: string;
  explain?: ReactNode;
}

export function ResultStep({
  result,
  units,
  unitId,
  exact,
  onChangeUnit,
  selectLabel,
  explain,
}: ResultStepProps) {
  const t = useT();
  return (
    <div className="flex flex-col gap-6">
      <Panel variant="stage" padding="lg" className="flex flex-col items-center gap-3 text-center">
        <p className="text-small font-medium text-ink-2">{t('onb.result.level')}</p>
        <p className="tabular font-display text-display font-semibold text-ink">{result.level}</p>
        {result.confidence === 'low' ? (
          <p lang="az" className="measure text-read text-ink-2">
            {t('onb.result.low')}
          </p>
        ) : null}
        {result.guessingPenalty ? (
          <p lang="az" className="measure text-read text-ink-2">
            {t('onb.result.guess')}
          </p>
        ) : null}
        {result.capped ? (
          <p lang="az" className="measure text-read text-ink-2">
            {t('onb.result.capped', { level: result.level })}
          </p>
        ) : null}
        {exact ? null : (
          <p lang="az" className="measure text-read text-ink-2">
            {t('onb.result.noUnit')}
          </p>
        )}
      </Panel>
      {explain}
      <Field label={selectLabel ?? t('onb.result.start')}>
        {(control) => (
          <Select
            {...control}
            value={unitId}
            onValueChange={onChangeUnit}
            options={units.map((unit) => ({
              value: unit.id,
              label: `${unit.level} ${unit.titleAz}`,
            }))}
          />
        )}
      </Field>
      <p lang="az" className="text-small text-ink-2">
        {t('onb.level.later')}
      </p>
    </div>
  );
}
