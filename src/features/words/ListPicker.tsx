import '@/i18n/dict/words';
import { ListPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckboxField } from '@/components/ui/Checkbox';
import { Field, Input } from '@/components/ui/Field';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import { useDatabase } from '@/data/db-context';
import type { ListRow } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { createList, setMembership } from './words-data';

interface ListPickerProps {
  lists: readonly ListRow[];
  memberOf: readonly string[];
  itemId: string;
  onChanged: () => void;
}

export function ListPicker({ lists, memberOf, itemId, onChanged }: ListPickerProps) {
  const t = useT();
  const { db } = useDatabase();
  const [name, setName] = useState('');
  const [taken, setTaken] = useState(false);

  const toggle = (listId: string, on: boolean) => {
    setMembership(db, listId, itemId, on, new Date()).then(onChanged, onChanged);
  };

  const create = (event: FormEvent) => {
    event.preventDefault();
    const now = new Date();
    createList(db, name, now)
      .then(async (list) => {
        if (!list) {
          setTaken(true);
          return;
        }
        await setMembership(db, list.id, itemId, true, now);
        setName('');
        setTaken(false);
        onChanged();
      })
      .catch(onChanged);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" size="sm" icon={<ListPlus size={18} aria-hidden="true" />}>
          {t('words.toList')}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" showClose>
        <div className="flex flex-col gap-3">
          <p className="pr-8 text-small font-medium text-ink-2">{t('words.lists')}</p>
          {lists.length === 0 ? (
            <p className="text-small text-ink-2">{t('words.toList.none')}</p>
          ) : (
            <ul className="m-0 flex max-h-56 list-none flex-col overflow-y-auto p-0">
              {lists.map((list) => (
                <li key={list.id}>
                  <CheckboxField
                    label={list.name}
                    checked={memberOf.includes(list.id)}
                    onCheckedChange={(checked) => {
                      toggle(list.id, checked === true);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={create} className="flex flex-col gap-2 border-t border-line pt-3">
            <Field
              label={t('words.toList.create')}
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
            <Button type="submit" size="sm" disabled={name.trim() === ''}>
              {t('words.list.create')}
            </Button>
          </form>
        </div>
      </PopoverContent>
    </Popover>
  );
}
