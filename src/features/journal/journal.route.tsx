import '@/i18n/dict/journal';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field, Textarea } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { useDatabase } from '@/data/db-context';
import type { JournalRow } from '@/data/schemas';
import { useReload } from '@/data/use-reload';
import { useT } from '@/i18n/use-t';
import { formatDateAz, weekdayAz } from '@/lib/datetime';
import {
  addEntry,
  groupByDay,
  loadJournal,
  removeEntry,
  updateEntry,
  wordCount,
  type JournalLang,
} from './journal-data';

const MAX = 4000;

function langOf(value: string): JournalLang {
  return value === 'en' ? 'en' : 'az';
}

function Composer({ onAdded }: { onAdded: () => void }) {
  const t = useT();
  const { db } = useDatabase();
  const [text, setText] = useState('');
  const [lang, setLang] = useState<JournalLang>('az');
  const [busy, setBusy] = useState(false);
  const save = () => {
    setBusy(true);
    addEntry(db, { text, lang }, new Date())
      .then(() => {
        setText('');
        showToast({ tone: 'success', message: t('journal.saved') });
        onAdded();
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('journal.failed') });
      })
      .finally(() => {
        setBusy(false);
      });
  };
  return (
    <Panel padding="md" className="flex flex-col gap-4">
      <h2 className="text-title-s font-semibold text-ink">{t('journal.new')}</h2>
      <Field label={t('journal.label')}>
        {(control) => (
          <Textarea
            {...control}
            lang={lang}
            rows={5}
            maxLength={MAX}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        )}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <SegmentedControl
          aria-label={t('journal.lang')}
          value={lang}
          onValueChange={(value) => {
            setLang(langOf(value));
          }}
          options={[
            { value: 'az', label: t('journal.lang.az') },
            { value: 'en', label: t('journal.lang.en') },
          ]}
        />
        <Button disabled={text.trim() === ''} loading={busy} onClick={save}>
          {t('action.save')}
        </Button>
      </div>
    </Panel>
  );
}

function Entry({ row, onChanged }: { row: JournalRow; onChanged: () => void }) {
  const t = useT();
  const { db } = useDatabase();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(row.text);
  const [removing, setRemoving] = useState(false);
  const id = row.id;
  if (id === undefined) return null;

  const save = () => {
    updateEntry(db, id, draft)
      .then(() => {
        setEditing(false);
        onChanged();
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('journal.failed') });
      });
  };

  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={row.lang === 'en' ? 'indigo' : 'neutral'}>
          {row.lang === 'en' ? t('journal.lang.en') : t('journal.lang.az')}
        </Badge>
        <span className="tabular text-small text-ink-2">
          {t('journal.words', { count: wordCount(row.text) })}
        </span>
      </div>
      {editing ? (
        <div className="flex flex-col gap-3">
          <Field label={t('journal.label')}>
            {(control) => (
              <Textarea
                {...control}
                lang={row.lang}
                rows={5}
                maxLength={MAX}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={draft.trim() === ''} onClick={save}>
              {t('action.save')}
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              onClick={() => {
                setDraft(row.text);
                setEditing(false);
              }}
            >
              {t('action.cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p
            lang={row.lang}
            className="measure whitespace-pre-wrap text-read text-ink [overflow-wrap:anywhere]"
          >
            {row.text}
          </p>
          <div className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant="tertiary"
              icon={<Pencil size={16} aria-hidden="true" />}
              onClick={() => {
                setDraft(row.text);
                setEditing(true);
              }}
            >
              {t('journal.edit')}
            </Button>
            <Button
              size="sm"
              variant="dangerQuiet"
              icon={<Trash2 size={16} aria-hidden="true" />}
              onClick={() => {
                setRemoving(true);
              }}
            >
              {t('journal.delete')}
            </Button>
          </div>
        </>
      )}
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        tone="danger"
        title={t('journal.delete.title')}
        description={t('journal.delete.body')}
        confirmLabel={t('journal.delete.confirm')}
        cancelLabel={t('action.cancel')}
        onConfirm={() => {
          removeEntry(db, id)
            .then(onChanged)
            .catch(() => undefined);
        }}
      />
    </li>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { state, reload } = useReload(() => loadJournal(db), [db]);
  const rows = state.status === 'ready' ? state.data : [];
  const days = groupByDay(rows);
  return (
    <>
      <PageHeader title={t('nav.journal')} description={t('journal.lead')} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Composer onAdded={reload} />
        {state.status === 'loading' ? <Skeleton className="h-32 w-full" aria-busy="true" /> : null}
        {state.status === 'error' ? <EmptyState title={t('journal.error')} /> : null}
        {state.status === 'ready' && rows.length === 0 ? (
          <p className="text-read text-ink-2">{t('journal.empty')}</p>
        ) : null}
        {days.map((day) => (
          <section
            key={day.date}
            aria-labelledby={`journal-${day.date}`}
            className="flex flex-col gap-1"
          >
            <h2 id={`journal-${day.date}`} className="text-small font-medium text-ink-2">
              {`${formatDateAz(day.date)}, ${weekdayAz(day.date).toLowerCase()}`}
            </h2>
            <Panel padding="none" className="px-4">
              <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
                {day.entries.map((row) => (
                  <Entry key={row.id} row={row} onChanged={reload} />
                ))}
              </ul>
            </Panel>
          </section>
        ))}
      </div>
    </>
  );
}
