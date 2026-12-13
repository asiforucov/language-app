import '@/i18n/dict/labs';
import { AudioLines, ChevronDown, Languages } from 'lucide-react';
import { Link } from 'react-router';
import { AudioButton } from '@/components/AudioControls';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { loadLabTexts } from './lab-data';
import { MouthDiagram } from './MouthDiagram';
import { CONNECTED_SPEECH, SOUNDS, WEAK_FORMS, type PhraseEntry, type SoundEntry } from './sounds';
import { LabTabs } from './LabTabs';

function PhraseRows({ rows }: { rows: readonly PhraseEntry[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {rows.map((row) => (
        <li
          key={row.text}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-m border border-line bg-paper p-3"
        >
          <div className="flex min-w-0 flex-col gap-0.5">
            <p lang="en" className="text-read font-medium text-ink">
              {row.text}
            </p>
            <p lang="en-fonipa" translate="no" className="text-small text-ink-2">
              {row.ipa}
            </p>
            <p lang="az" className="text-small text-ink-2">
              {row.noteAz}
            </p>
          </div>
          <div className="flex gap-2">
            <AudioButton text={row.text} accent="us" hideText />
            <AudioButton text={row.text} accent="uk" hideText />
          </div>
        </li>
      ))}
    </ul>
  );
}

function SoundCard({ sound }: { sound: SoundEntry }) {
  const t = useT();
  const { articulation } = sound;
  const facts = [
    articulation.voiced ? t('labs.pronounce.voiced') : t('labs.pronounce.voiceless'),
    ...(articulation.air ? [t('labs.pronounce.air')] : []),
    ...(articulation.nasal ? [t('labs.pronounce.nasal')] : []),
  ];
  return (
    <details className="group rounded-m border border-line bg-paper open:border-indigo">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 rounded-m px-4 py-3 marker:hidden hover:bg-mist">
        <span
          lang="en-fonipa"
          translate="no"
          className="grid w-16 shrink-0 place-items-center font-sans text-title font-bold text-indigo"
        >
          {sound.symbol}
        </span>
        <span className="flex min-w-0 flex-col">
          <span lang="en" className="text-body font-medium text-ink">
            {sound.word}
          </span>
          <span lang="en-fonipa" translate="no" className="text-small text-ink-2">
            {sound.ipa}
          </span>
        </span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className="ml-auto shrink-0 text-ink-2 transition-transform fast group-open:rotate-180"
        />
      </summary>
      <div className="grid gap-6 border-t border-line p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-3">
          <MouthDiagram
            articulation={articulation}
            label={t('labs.pronounce.diagram', { sound: sound.symbol })}
          />
          <ul className="m-0 flex list-none flex-wrap justify-center gap-x-4 gap-y-1 p-0 text-small text-ink-2">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-1">
            <h3 className="text-small font-medium text-ink-2">{t('labs.pronounce.how')}</h3>
            <p lang="az" className="text-read text-ink">
              {sound.tipAz}
            </p>
            <div className="flex gap-2 pt-1">
              <AudioButton text={sound.word.split(',')[0] ?? sound.word} accent="us" />
              <AudioButton text={sound.word.split(',')[0] ?? sound.word} accent="uk" />
            </div>
          </section>
          <section className="flex flex-col gap-1">
            <h3 className="text-small font-medium text-ink-2">{t('labs.pronounce.slip')}</h3>
            <p lang="az" className="text-read text-ink">
              {sound.slipAz}
            </p>
          </section>
          {sound.pairs.length > 0 ? (
            <section className="flex flex-col gap-2">
              <h3 className="text-small font-medium text-ink-2">{t('labs.pronounce.pairs')}</h3>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {sound.pairs.map((pair) => (
                  <li
                    key={pair.join('-')}
                    lang="en"
                    className="rounded-full bg-mist px-3 py-1 text-small text-ink"
                  >
                    {pair[0]} / {pair[1]}
                  </li>
                ))}
              </ul>
              <Button asChild variant="secondary" size="sm" className="self-start">
                <Link to={`/practice/pronounce/pairs?kind=${sound.id}`}>
                  {t('labs.pronounce.practise')}
                </Link>
              </Button>
            </section>
          ) : null}
        </div>
      </div>
    </details>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const loaded = useAsync(() => loadLabTexts(db, content, { open: true }), [db]);
  const stressReady =
    loaded.status === 'ready' &&
    loaded.data.pool.some((exercise) => exercise.type === 'stress-tap');

  return (
    <>
      <PageHeader title={t('nav.pronounce')} description={t('labs.pronounce.lead')} />
      <LabTabs />
      <div className="flex max-w-4xl flex-col gap-10">
        <div className="grid gap-4 sm:grid-cols-2">
          <Panel variant="stage" padding="lg" className="flex flex-col gap-4">
            <header className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo-soft text-indigo"
              >
                <Languages size={22} />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-title-s font-semibold text-ink">
                  {t('labs.pairs.title')}
                </h2>
                <p className="text-read text-ink-2">{t('labs.pairs.body')}</p>
              </div>
            </header>
            <Button asChild className="self-start">
              <Link to="/practice/pronounce/pairs?kind=all">{t('labs.start')}</Link>
            </Button>
          </Panel>
          <Panel variant="plain" padding="lg" className="flex flex-col gap-4">
            <header className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo-soft text-indigo"
              >
                <AudioLines size={22} />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-title-s font-semibold text-ink">
                  {t('labs.pronounce.stressTitle')}
                </h2>
                <p className="text-read text-ink-2">{t('labs.pronounce.stressBody')}</p>
              </div>
            </header>
            {stressReady ? (
              <Button asChild variant="secondary" className="self-start">
                <Link to="/practice/pronounce/stress">{t('labs.start')}</Link>
              </Button>
            ) : (
              <div className="flex flex-col items-start gap-2">
                <p className="text-small text-ink-2">{t('labs.notReady')}</p>
                <Button asChild variant="secondary">
                  <Link to="/today">{t('labs.toLesson')}</Link>
                </Button>
              </div>
            )}
          </Panel>
        </div>

        <section aria-labelledby="sound-library" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="sound-library" className="font-display text-title-s font-semibold text-ink">
              {t('labs.pronounce.library')}
            </h2>
            <p className="measure text-read text-ink-2">{t('labs.pronounce.libraryLead')}</p>
          </div>
          <div className="flex flex-col gap-2">
            {SOUNDS.map((sound) => (
              <SoundCard key={sound.id} sound={sound} />
            ))}
          </div>
        </section>

        <section aria-labelledby="weak-forms" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="weak-forms" className="font-display text-title-s font-semibold text-ink">
              {t('labs.pronounce.weak')}
            </h2>
            <p className="measure text-read text-ink-2">{t('labs.pronounce.weakLead')}</p>
          </div>
          <PhraseRows rows={WEAK_FORMS} />
        </section>

        <section aria-labelledby="connected-speech" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="connected-speech" className="font-display text-title-s font-semibold text-ink">
              {t('labs.pronounce.connected')}
            </h2>
            <p className="measure text-read text-ink-2">{t('labs.pronounce.connectedLead')}</p>
          </div>
          <PhraseRows rows={CONNECTED_SPEECH} />
        </section>
      </div>
    </>
  );
}
