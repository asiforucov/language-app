import '@/i18n/dict/labs';
import '@/i18n/dict/lesson';
import { Check, ExternalLink } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { EmptyState } from '@/components/ui/EmptyState';
import { Textarea } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { checkWriting } from '@/engine/error-patterns';
import { useT } from '@/i18n/use-t';
import { RatingScale } from '../lesson/exercises/SelfRatedExercise';
import { WritingChecks } from '../lesson/exercises/WritingChecks';
import { loadDraft, loadTask, saveDraft, submitWriting, type WriteTask } from './write-data';

const AUTOSAVE_MS = 2000;

type Phase = 'write' | 'review' | 'saved';
type SaveState = 'idle' | 'pending' | 'saved';

function includes(text: string, chunk: string): boolean {
  const fixed = chunk
    .replace(/\.\.\./g, '')
    .trim()
    .toLowerCase();
  return fixed !== '' && text.toLowerCase().includes(fixed);
}

function Editor({ task, initial }: { task: WriteTask; initial: string }) {
  const t = useT();
  const { db } = useDatabase();
  const [text, setText] = useState(initial);
  const [phase, setPhase] = useState<Phase>('write');
  const reviewRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (phase !== 'review') return;
    const heading = reviewRef.current;
    if (!heading) return;
    heading.focus({ preventScroll: true });
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    heading.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }, [phase]);
  const [save, setSave] = useState<SaveState>('idle');
  const [rating, setRating] = useState('');
  const [ticked, setTicked] = useState<boolean[]>(() => task.checklistAz.map(() => false));
  const [startedAt] = useState(() => Date.now());
  const latest = useRef(text);
  const dirty = useRef(false);

  const gaps = (text.match(/_{3,}/g) ?? []).length;
  const report = useMemo(
    () =>
      checkWriting(text.replace(/_{3,}/g, ' '), {
        minWords: task.minWords,
        maxWords: task.maxWords,
        requiredChunks: task.requiredChunks,
        level: task.level,
      }),
    [text, task],
  );
  const written = text.trim() !== '' && text.trim() !== task.frame.trim();

  const flush = useCallback(() => {
    if (!dirty.current) return Promise.resolve();
    dirty.current = false;
    return saveDraft(db, task.id, latest.current, new Date());
  }, [db, task.id]);

  useEffect(() => {
    if (save !== 'pending') return;
    const timer = window.setTimeout(() => {
      flush().then(
        () => {
          setSave('saved');
        },
        () => undefined,
      );
    }, AUTOSAVE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [save, text, flush]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      void flush();
    };
  }, [flush]);

  const change = (value: string) => {
    latest.current = value;
    dirty.current = true;
    setText(value);
    setSave('pending');
  };

  const submit = () => {
    if (rating === '') return;
    const seconds = (Date.now() - startedAt) / 1000;
    flush()
      .then(() =>
        submitWriting(db, task, text, Number(rating) as 1 | 2 | 3 | 4, seconds, new Date()),
      )
      .then(
        () => {
          setPhase('saved');
          showToast({ message: t('labs.write.submitted'), tone: 'success' });
        },
        () => {
          showToast({ message: t('lesson.saveFailed'), tone: 'warning' });
        },
      );
  };

  const locked = phase !== 'write';
  const used = (chunk: string) => task.kind === 'unit' && includes(text, chunk);
  return (
    <>
      <PageHeader
        title={task.titleAz}
        description={task.promptAz}
        actions={
          <Button asChild variant="tertiary" size="sm">
            <Link to="/lab/write">{t('labs.write.back')}</Link>
          </Button>
        }
      />
      <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel variant="stage" padding="lg" className="flex min-w-0 flex-col gap-4">
          {task.kind === 'unit' ? (
            <p lang="en" className="text-read text-ink-2">
              {task.promptEn}
            </p>
          ) : null}
          <Textarea
            lang="en"
            value={text}
            readOnly={locked}
            rows={10}
            aria-label={t('ex.writeHere')}
            autoCapitalize="sentences"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(event) => {
              change(event.target.value);
            }}
            className="min-h-64 text-read"
          />
          {gaps > 0 ? (
            <p role="status" className="rounded-m bg-saffron-soft px-3 py-2 text-small text-ink">
              {t('labs.write.gaps', { count: gaps })}
            </p>
          ) : null}
          <div className="flex flex-col gap-2">
            <WritingChecks
              report={report}
              minWords={task.minWords}
              maxWords={task.maxWords}
              written={written}
            />
          </div>
          <p role="status" className="text-small text-ink-2">
            {save === 'pending'
              ? t('labs.write.saving')
              : save === 'saved'
                ? t('labs.write.saved')
                : ''}
          </p>
          {phase === 'write' ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                disabled={!written || gaps > 0}
                onClick={() => {
                  setPhase('review');
                }}
              >
                {t('labs.write.finish')}
              </Button>
              <Button asChild variant="tertiary" size="sm">
                <a href="https://writeandimprove.com/" target="_blank" rel="noopener noreferrer">
                  {t('labs.write.external')}
                  <ExternalLink size={14} aria-hidden="true" />
                  <span className="sr-only">, {t('labs.write.opensNew')}</span>
                </a>
              </Button>
            </div>
          ) : null}
        </Panel>

        <aside className="flex min-w-0 flex-col gap-4">
          {task.chunkHints.length > 0 ? (
            <Panel variant="plain" padding="md" className="flex flex-col gap-2">
              <h2 className="text-small font-medium text-ink-2">{t('labs.write.useful')}</h2>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {task.chunkHints.map((chunk) => (
                  <li key={chunk}>
                    <Badge tone={used(chunk) ? 'leaf' : 'neutral'}>
                      {used(chunk) ? <Check size={12} aria-hidden="true" /> : null}
                      <span lang="en">{chunk}</span>
                    </Badge>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {phase !== 'write' ? (
            <Panel variant="plain" padding="md" className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <h2
                  ref={reviewRef}
                  tabIndex={-1}
                  className="text-small font-medium text-ink-2 outline-none"
                >
                  {t('labs.write.model')}
                </h2>
                {task.models.map((model) => (
                  <p key={model} lang="en" className="whitespace-pre-line text-read text-ink">
                    {model}
                  </p>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <h2 className="text-small font-medium text-ink-2">{t('labs.write.rubric')}</h2>
                <ul className="m-0 flex list-none flex-col gap-1 p-0 text-small text-ink-2">
                  {task.rubric.map((row) => (
                    <li key={row.criterionAz}>
                      <span lang="az" className="font-medium text-ink">
                        {row.criterionAz}
                      </span>
                      {`: ${row.levelsAz.join(' / ')}`}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-1">
                <h2 className="text-small font-medium text-ink-2">{t('labs.write.checklist')}</h2>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {task.checklistAz.map((item, index) => (
                    <li key={item}>
                      <label className="flex items-start gap-3 py-1 text-read text-ink">
                        <Checkbox
                          checked={ticked[index] ?? false}
                          disabled={phase === 'saved'}
                          onCheckedChange={(value) => {
                            setTicked((current) =>
                              current.map((on, at) => (at === index ? value === true : on)),
                            );
                          }}
                        />
                        <span lang="az">{item}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
              <RatingScale
                picked={rating}
                locked={phase === 'saved'}
                onPick={(value) => {
                  setRating(String(value));
                }}
              />
              {phase === 'review' ? (
                <div className="flex flex-wrap gap-3">
                  <Button disabled={rating === ''} onClick={submit}>
                    {t('labs.write.submit')}
                  </Button>
                  <Button
                    variant="tertiary"
                    onClick={() => {
                      setPhase('write');
                    }}
                  >
                    {t('labs.write.rewrite')}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={() => {
                      setPhase('write');
                      setRating('');
                      setTicked(task.checklistAz.map(() => false));
                    }}
                  >
                    {t('labs.write.rewrite')}
                  </Button>
                  <Button asChild variant="tertiary">
                    <Link to="/lab/write">{t('labs.write.back')}</Link>
                  </Button>
                </div>
              )}
            </Panel>
          ) : null}
        </aside>
      </div>
    </>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const { taskId = '' } = useParams();
  const loaded = useAsync(async () => {
    const task = await loadTask(content, taskId);
    return task ? { task, draft: await loadDraft(db, task.id) } : null;
  }, [db, taskId]);
  if (loaded.status === 'loading') return <Skeleton className="h-96 w-full max-w-3xl" />;
  if (loaded.status === 'error' || loaded.data === null) {
    return (
      <EmptyState
        title={t('labs.write.missing')}
        description={t('labs.write.missingBody')}
        action={
          <Button asChild variant="secondary">
            <Link to="/lab/write">{t('labs.write.back')}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <Editor
      key={loaded.data.task.id}
      task={loaded.data.task}
      initial={loaded.data.draft ?? loaded.data.task.frame}
    />
  );
}
