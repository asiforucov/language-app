import '@/i18n/dict/reflection';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Textarea } from '@/components/ui/Field';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { showToast } from '@/components/ui/Toast';
import { useDatabase } from '@/data/db-context';
import type { Reflection } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { saveReflection } from './reflection-data';

interface ReflectionFormProps {
  onSaved: (row: Reflection) => void;
  onLater?: () => void;
}

const SCALE = ['1', '2', '3', '4', '5'] as const;

export function ReflectionForm({ onSaved, onLater }: ReflectionFormProps) {
  const t = useT();
  const { db } = useDatabase();
  const [confidence, setConfidence] = useState<string>('');
  const [focus, setFocus] = useState('');
  const [busy, setBusy] = useState(false);

  const save = () => {
    setBusy(true);
    saveReflection(db, { confidence: Number(confidence), focus }, new Date())
      .then((row) => {
        showToast({ tone: 'success', message: t('reflection.saved') });
        onSaved(row);
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('reflection.failed') });
      })
      .finally(() => {
        setBusy(false);
      });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <p id="reflection-q1" className="text-body font-medium text-ink">
          {t('reflection.q1')}
        </p>
        <SegmentedControl
          aria-label={t('reflection.q1')}
          value={confidence}
          onValueChange={setConfidence}
          options={SCALE.map((value) => ({ value, label: value }))}
          className="max-w-xs"
          fullWidth
        />
        <p className="text-small text-ink-2">{t('reflection.scale')}</p>
      </div>
      <Field label={t('reflection.q2')} hint={t('reflection.q2.hint')}>
        {(control) => (
          <Textarea
            {...control}
            rows={2}
            maxLength={300}
            value={focus}
            onChange={(event) => {
              setFocus(event.target.value);
            }}
          />
        )}
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={confidence === ''} loading={busy} onClick={save}>
          {t('action.save')}
        </Button>
        {onLater ? (
          <Button variant="tertiary" onClick={onLater}>
            {t('reflection.later')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
