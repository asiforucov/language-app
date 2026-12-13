import '@/i18n/dict/words';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Textarea } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Skeleton';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { loadNote, saveNote } from './words-data';

type Status = 'idle' | 'saved' | 'failed';

function NoteForm({ itemId, initial }: { itemId: string; initial: string }) {
  const t = useT();
  const { db } = useDatabase();
  const [text, setText] = useState(initial);
  const [stored, setStored] = useState(initial);
  const [status, setStatus] = useState<Status>('idle');

  const save = () => {
    saveNote(db, itemId, text, new Date()).then(
      () => {
        setStored(text.trim());
        setStatus('saved');
      },
      () => {
        setStatus('failed');
      },
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <Field
        label={t('words.detail.note')}
        hint={t('words.detail.noteHint')}
        {...(status === 'failed' ? { error: t('words.detail.noteFailed') } : {})}
      >
        {(control) => (
          <Textarea
            {...control}
            rows={3}
            maxLength={600}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setStatus('idle');
            }}
          />
        )}
      </Field>
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="sm" disabled={text.trim() === stored} onClick={save}>
          {t('action.save')}
        </Button>
        <p role="status" className="text-small text-leaf">
          {status === 'saved' ? t('words.detail.noteSaved') : ''}
        </p>
      </div>
    </div>
  );
}

export function NoteEditor({ itemId }: { itemId: string }) {
  const { db } = useDatabase();
  const loaded = useAsync(() => loadNote(db, itemId), [db, itemId]);
  if (loaded.status !== 'ready') return <Skeleton className="h-32 w-full" />;
  return <NoteForm key={itemId} itemId={itemId} initial={loaded.data} />;
}
