import '@/i18n/dict/words';
import { Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { Field, Input } from '@/components/ui/Field';
import { useDatabase } from '@/data/db-context';
import type { ListRow } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { createList, deleteList, renameList } from './words-data';

type Editing = { mode: 'create' } | { mode: 'rename'; list: ListRow };

interface ListsBarProps {
  lists: readonly ListRow[];
  counts: ReadonlyMap<string, number>;
  activeId: string | null;
  onSelect: (id: string | null) => void;
  onChanged: () => void;
}

export function ListsBar({ lists, counts, activeId, onSelect, onChanged }: ListsBarProps) {
  const t = useT();
  const { db } = useDatabase();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState('');
  const [taken, setTaken] = useState(false);
  const [removing, setRemoving] = useState(false);
  const active = lists.find((list) => list.id === activeId) ?? null;
  const size = active ? (counts.get(active.id) ?? 0) : 0;

  const open = (next: Editing) => {
    setName(next.mode === 'rename' ? next.list.name : '');
    setTaken(false);
    setEditing(next);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    const done = (ok: boolean, id?: string) => {
      if (!ok) {
        setTaken(true);
        return;
      }
      setEditing(null);
      if (id) onSelect(id);
      onChanged();
    };
    if (editing.mode === 'create') {
      createList(db, name, new Date()).then((row) => {
        done(row !== null, row?.id);
      }, onChanged);
    } else {
      renameList(db, editing.list.id, name).then(done, onChanged);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t('words.lists')} className="flex flex-wrap items-center gap-2">
        {lists.map((list) => (
          <Chip
            key={list.id}
            selected={list.id === activeId}
            onClick={() => {
              onSelect(list.id === activeId ? null : list.id);
            }}
          >
            {list.name}
            <Badge numeric>{counts.get(list.id) ?? 0}</Badge>
          </Chip>
        ))}
        <Button
          variant="tertiary"
          size="sm"
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => {
            open({ mode: 'create' });
          }}
        >
          {t('words.list.new')}
        </Button>
      </div>

      {active ? (
        <div className="flex flex-wrap items-center gap-2">
          {size > 0 ? (
            <Button asChild size="sm" icon={<Play size={16} aria-hidden="true" />}>
              <Link to={`/review?list=${encodeURIComponent(active.id)}`}>
                {t('words.list.practise')}
              </Link>
            </Button>
          ) : (
            <p className="text-small text-ink-2">{t('words.list.empty')}</p>
          )}
          <Button
            variant="tertiary"
            size="sm"
            icon={<Pencil size={16} aria-hidden="true" />}
            onClick={() => {
              open({ mode: 'rename', list: active });
            }}
          >
            {t('words.list.rename')}
          </Button>
          <Button
            variant="dangerQuiet"
            size="sm"
            icon={<Trash2 size={16} aria-hidden="true" />}
            onClick={() => {
              setRemoving(true);
            }}
          >
            {t('words.list.delete')}
          </Button>
        </div>
      ) : null}

      <Dialog
        open={editing !== null}
        onOpenChange={(next) => {
          if (!next) setEditing(null);
        }}
        title={editing?.mode === 'rename' ? t('words.list.rename') : t('words.list.new')}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(null);
              }}
            >
              {t('action.cancel')}
            </Button>
            <Button type="submit" form="list-form" disabled={name.trim() === ''}>
              {editing?.mode === 'rename' ? t('action.save') : t('words.list.create')}
            </Button>
          </>
        }
      >
        <form id="list-form" onSubmit={submit}>
          <Field
            label={t('words.list.name')}
            hint={t('words.list.nameHint')}
            {...(taken ? { error: t('words.list.exists') } : {})}
          >
            {(control) => (
              <Input
                {...control}
                value={name}
                maxLength={40}
                autoComplete="off"
                onChange={(event) => {
                  setName(event.target.value);
                  setTaken(false);
                }}
              />
            )}
          </Field>
        </form>
      </Dialog>

      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={t('words.list.deleteTitle')}
        description={t('words.list.deleteBody')}
        confirmLabel={t('words.list.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (!active) return;
          deleteList(db, active.id).then(() => {
            onSelect(null);
            onChanged();
          }, onChanged);
        }}
      />
    </div>
  );
}
