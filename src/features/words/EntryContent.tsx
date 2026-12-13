import '@/i18n/dict/words';
import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { useUiStore } from '@/app/ui-store';
import { AudioButton, AudioControls } from '@/components/AudioControls';
import { IpaText } from '@/components/IpaText';
import { RespellText } from '@/components/RespellText';
import { Button } from '@/components/ui/Button';
import type { Chunk, CustomItem, Example, Sense, Word } from '@/data/schemas';
import { useT } from '@/i18n/use-t';
import { POS_AZ } from '../lesson/pos-labels';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-small font-medium text-ink-2">{title}</h3>
      {children}
    </section>
  );
}

function Tokens({ items }: { items: readonly string[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {items.map((item) => (
        <li key={item} lang="en" className="rounded-full bg-mist px-3 py-1 text-small text-ink">
          {item}
        </li>
      ))}
    </ul>
  );
}

function Examples({ examples }: { examples: readonly Example[] }) {
  const accent = useUiStore((state) => state.accent);
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {examples.map((example) => (
        <li key={example.id} className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p lang="en" className="text-read text-ink">
              {example.en}
            </p>
            <p lang="az" className="text-small text-ink-2">
              {example.az}
            </p>
          </div>
          <AudioButton text={example.en} accent={accent} hideText />
        </li>
      ))}
    </ul>
  );
}

function YouGlish({ text }: { text: string }) {
  const t = useT();
  const slug = encodeURIComponent(
    text
      .replace(/\s*(\.\.\.|…)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  return (
    <Section title={t('words.detail.listen')}>
      <div className="flex flex-wrap gap-2">
        {(['us', 'uk'] as const).map((accent) => (
          <Button key={accent} asChild variant="secondary" size="sm">
            <a
              href={`https://youglish.com/pronounce/${slug}/english/${accent}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {accent === 'us' ? 'US' : 'UK'}
              <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only">, {t('words.detail.external')}</span>
            </a>
          </Button>
        ))}
      </div>
    </Section>
  );
}

export function WordContent({ word, sense }: { word: Word; sense: Sense }) {
  const t = useT();
  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small">
          <span className="text-ink-2">{POS_AZ[word.pos]}</span>
          <span className="flex items-center gap-1.5">
            <span className="text-ink-2">US</span>
            <IpaText value={word.ipa.us} />
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-ink-2">UK</span>
            <IpaText value={word.ipa.uk} />
          </span>
        </div>
        {word.respellAz ? <RespellText value={word.respellAz.us} className="text-read" /> : null}
        <AudioControls text={word.lemma} />
      </div>
      <Section title={t('words.detail.meaning')}>
        <p lang="az" className="text-read font-medium text-ink">
          {sense.meaningAz.join(', ')}
        </p>
        {sense.definitionEn ? (
          <p lang="en" className="text-small text-ink-2">
            {sense.definitionEn}
          </p>
        ) : null}
        {word.noteAz ? (
          <p lang="az" className="text-small text-ink-2">
            {word.noteAz}
          </p>
        ) : null}
      </Section>
      {word.falseFriend ? (
        <div className="flex flex-col gap-1 rounded-m border border-saffron bg-saffron-soft p-3">
          <h3 className="text-small font-medium text-ink">{t('words.detail.falseFriend')}</h3>
          <p lang="az" className="text-small text-ink">
            {word.falseFriend.trapAz}
          </p>
          <p lang="az" className="text-small text-ink-2">
            {word.falseFriend.noteAz}
          </p>
        </div>
      ) : null}
      <Section title={t('words.detail.examples')}>
        <Examples examples={sense.examples} />
      </Section>
      {word.collocations && word.collocations.length > 0 ? (
        <Section title={t('words.detail.collocations')}>
          <Tokens items={word.collocations} />
        </Section>
      ) : null}
      {word.family && word.family.length > 0 ? (
        <Section title={t('words.detail.family')}>
          <Tokens items={word.family} />
        </Section>
      ) : null}
      {word.synonyms && word.synonyms.length > 0 ? (
        <Section title={t('words.detail.synonyms')}>
          <Tokens items={word.synonyms} />
        </Section>
      ) : null}
      {word.antonyms && word.antonyms.length > 0 ? (
        <Section title={t('words.detail.antonyms')}>
          <Tokens items={word.antonyms} />
        </Section>
      ) : null}
      {word.mnemonic ? (
        <Section title={t('words.detail.mnemonic')}>
          <p lang="az" className="text-small text-ink">
            {word.mnemonic.keywordAz}
          </p>
          <p lang="az" className="text-small text-ink-2">
            {word.mnemonic.sceneAz}
          </p>
        </Section>
      ) : null}
      <YouGlish text={word.lemma} />
    </>
  );
}

export function ChunkContent({ chunk }: { chunk: Chunk }) {
  const t = useT();
  return (
    <>
      <div className="flex flex-col gap-2">
        {chunk.ipaHint ? <IpaText value={chunk.ipaHint} className="text-small" /> : null}
        <AudioControls text={chunk.text.replace(/\s*(\.\.\.|…)\s*/g, ' ').trim()} />
      </div>
      <Section title={t('words.detail.meaning')}>
        <p lang="az" className="text-read font-medium text-ink">
          {chunk.meaningAz}
        </p>
      </Section>
      <Section title={t('words.detail.examples')}>
        <Examples examples={chunk.examples} />
      </Section>
      <YouGlish text={chunk.text} />
    </>
  );
}

export function CustomContent({ item }: { item: CustomItem }) {
  const t = useT();
  return (
    <>
      <AudioControls text={item.front} />
      <Section title={t('words.detail.meaning')}>
        <p lang="az" className="text-read font-medium text-ink">
          {item.back}
        </p>
      </Section>
      {item.example ? (
        <Section title={t('words.detail.examples')}>
          <p lang="en" className="text-read text-ink">
            {item.example}
          </p>
        </Section>
      ) : null}
      <YouGlish text={item.front} />
    </>
  );
}
