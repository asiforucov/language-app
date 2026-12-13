import '@/i18n/dict/words';
import { Link, useNavigate } from 'react-router';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useShellStore } from '@/app/shell-store';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { showToast } from '@/components/ui/Toast';
import { useDatabase } from '@/data/db-context';
import { useT } from '@/i18n/use-t';
import { foldAz } from '@/lib/text';
import { useBank } from './use-bank';
import type { WordEntry } from './word-bank';
import {
  addItemCards,
  createCustom,
  findDuplicate,
  type Bank,
  type CustomKind,
} from './words-data';

interface Found {
  entry: WordEntry;
  example: string | undefined;
}

function lookupFront(bank: Bank, front: string): Found | null {
  const wanted = foldAz(front).trim();
  if (wanted === '') return null;
  const entry = bank.entries.find(
    (candidate) =>
      (candidate.kind === 'word' || candidate.kind === 'chunk') &&
      foldAz(candidate.title).trim() === wanted,
  );
  if (!entry) return null;
  const word = bank.words.get(entry.itemId.split('#')[0] ?? '');
  const chunk = bank.chunks.get(entry.itemId);
  const example = word?.senses[0]?.examples[0]?.en ?? chunk?.examples[0]?.en;
  return { entry, example };
}

interface FormErrors {
  front?: string;
  back?: string;
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const navigate = useNavigate();
  const level = useShellStore((state) => state.level);
  const { state } = useBank();
  const [mode, setMode] = useState<CustomKind>('custom');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [example, setExample] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const frontRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLInputElement>(null);

  const found = useMemo(
    () => (state.status === 'ready' && mode === 'custom' ? lookupFront(state.data, front) : null),
    [state, mode, front],
  );
  const sentence = mode === 'sentence';

  const addReady = (entry: WordEntry) => {
    setSaving(true);
    addItemCards(db, entry.itemId, entry.kind, entry.level, new Date()).then(
      () => {
        showToast({ message: t('words.new.done'), tone: 'success' });
        void navigate(`/words/${encodeURIComponent(entry.itemId)}`);
      },
      () => {
        setFailed(true);
        setSaving(false);
      },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: FormErrors = {};
    if (front.trim() === '') next.front = t('words.new.errFront');
    if (back.trim() === '') next.back = t('words.new.errBack');
    setErrors(next);
    setFailed(false);
    if (next.front || next.back) {
      (next.front ? frontRef : backRef).current?.focus();
      return;
    }
    setSaving(true);
    db.customItems
      .toArray()
      .then(async (all) => {
        const existing = findDuplicate(all, mode, front);
        if (existing) {
          setDuplicate(existing.id);
          setSaving(false);
          return;
        }
        const item = await createCustom(
          db,
          { kind: mode, front, back, ...(example.trim() !== '' && !sentence ? { example } : {}) },
          level,
          new Date(),
        );
        showToast({ message: t('words.new.done'), tone: 'success' });
        void navigate(`/words/${encodeURIComponent(item.id)}`);
      })
      .catch(() => {
        setFailed(true);
        setSaving(false);
      });
  };

  return (
    <>
      <PageHeader
        title={t('words.new.title')}
        className="max-w-xl"
        description={t('words.new.lead')}
        actions={
          <Button asChild variant="tertiary" size="sm">
            <Link to="/words">{t('words.back')}</Link>
          </Button>
        }
      />
      <Panel variant="stage" padding="lg" className="max-w-xl">
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <span id="mode-label" className="text-small font-medium text-ink">
              {t('words.new.what')}
            </span>
            <SegmentedControl
              aria-label={t('words.new.what')}
              value={mode}
              onValueChange={(value) => {
                setMode(value === 'sentence' ? 'sentence' : 'custom');
                setDuplicate(null);
                setErrors({});
              }}
              options={[
                { value: 'custom', label: t('words.new.modeWord') },
                { value: 'sentence', label: t('words.new.modeSentence') },
              ]}
            />
          </div>

          <Field
            label={sentence ? t('words.new.frontSentence') : t('words.new.frontWord')}
            required
            {...(errors.front ? { error: errors.front } : {})}
          >
            {(control) => (
              <Input
                {...control}
                ref={frontRef}
                lang="en"
                value={front}
                maxLength={200}
                autoComplete="off"
                autoCapitalize="off"
                onChange={(event) => {
                  setFront(event.target.value);
                  setDuplicate(null);
                  setErrors(({ front: _front, ...rest }) => rest);
                }}
              />
            )}
          </Field>

          {found ? (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-m border border-indigo bg-indigo-soft p-3"
            >
              <p className="text-small font-medium text-ink">{t('words.new.found')}</p>
              <p className="text-read text-ink">
                <span lang="en" className="font-medium">
                  {found.entry.title}
                </span>
                {': '}
                <span lang="az">{found.entry.meaning}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {found.entry.cards.length === 0 ? (
                  <Button
                    size="sm"
                    disabled={saving}
                    onClick={() => {
                      addReady(found.entry);
                    }}
                  >
                    {t('words.new.useFound')}
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="secondary">
                    <Link to={`/words/${encodeURIComponent(found.entry.itemId)}`}>
                      {t('words.inCards')}
                    </Link>
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setBack(found.entry.meaning);
                    if (found.example && example.trim() === '') setExample(found.example);
                  }}
                >
                  {t('words.new.fill')}
                </Button>
              </div>
            </div>
          ) : null}

          <Field
            label={sentence ? t('words.new.backSentence') : t('words.new.backWord')}
            required
            {...(errors.back ? { error: errors.back } : {})}
          >
            {(control) => (
              <Input
                {...control}
                ref={backRef}
                lang="az"
                value={back}
                maxLength={200}
                autoComplete="off"
                onChange={(event) => {
                  setBack(event.target.value);
                  setErrors(({ back: _back, ...rest }) => rest);
                }}
              />
            )}
          </Field>

          {sentence ? null : (
            <Field label={t('words.new.example')} hint={t('words.new.optional')}>
              {(control) => (
                <Input
                  {...control}
                  lang="en"
                  value={example}
                  maxLength={200}
                  autoComplete="off"
                  onChange={(event) => {
                    setExample(event.target.value);
                  }}
                />
              )}
            </Field>
          )}

          {duplicate ? (
            <p role="alert" className="text-small text-brick">
              {t('words.new.errDuplicate')}{' '}
              <Link
                to={`/words/${encodeURIComponent(duplicate)}`}
                className="font-medium underline underline-offset-2"
              >
                {t('words.new.openExisting')}
              </Link>
            </p>
          ) : null}
          {failed ? (
            <p role="alert" className="text-small text-brick">
              {t('words.new.failed')}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={saving}>
              {t('words.new.save')}
            </Button>
          </div>
        </form>
      </Panel>
    </>
  );
}
