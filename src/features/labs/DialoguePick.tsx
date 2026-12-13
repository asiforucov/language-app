import '@/i18n/dict/labs';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { useT } from '@/i18n/use-t';
import type { LabTexts } from './lab-data';

export function DialoguePick({
  texts,
  value,
  onChange,
  roleOnly,
}: {
  texts: LabTexts;
  value: string;
  onChange: (id: string) => void;
  roleOnly: boolean;
}) {
  const t = useT();
  const options = texts.dialogues
    .filter((dialogue) => !roleOnly || dialogue.roleplay !== undefined)
    .map((dialogue) => ({ value: dialogue.id, label: dialogue.scenarioAz }));
  if (options.length === 0) return null;
  return (
    <Field label={t('labs.speak.pick')}>
      {(control) => (
        <Select
          {...control}
          options={options}
          value={
            options.some((option) => option.value === value) ? value : (options[0]?.value ?? '')
          }
          onValueChange={onChange}
        />
      )}
    </Field>
  );
}
