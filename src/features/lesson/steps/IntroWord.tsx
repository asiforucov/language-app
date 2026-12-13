import { TriangleAlert } from 'lucide-react';
import { IpaText } from '@/components/IpaText';
import { RespellText } from '@/components/RespellText';
import { Badge } from '@/components/ui/Badge';
import { Panel } from '@/components/ui/Panel';
import { StatusBanner } from '@/components/StatusBanner';
import { useT } from '@/i18n/use-t';
import { emojiSrc } from '../exercises/ChoiceExercise';
import { useLessonEnv } from '../lesson-env';
import { POS_AZ } from '../pos-labels';
import { useAutoplay, usePlayback } from '../playback';
import { PlayBar } from '../PlayBar';
import { Highlighted } from './Highlighted';

interface IntroWordProps {
  itemId: string;
}

export function IntroWord({ itemId }: IntroWordProps) {
  const t = useT();
  const { ctx } = useLessonEnv();
  const { accent } = usePlayback();
  const found = ctx.sense(itemId);
  const lemma = found?.word.lemma ?? null;
  useAutoplay(lemma);
  if (!found) return null;
  const { word, sense } = found;
  const respell = word.respellAz
    ? accent === 'uk'
      ? (word.respellAz.uk ?? word.respellAz.us)
      : word.respellAz.us
    : null;
  const multi = word.senses.length > 1;

  return (
    <Panel variant="stage" padding="lg" className="flex flex-col items-center gap-5 text-center">
      <h2 className="text-small font-medium text-ink-2">
        {t('step.newWord')}
        {multi ? ` ${sense.n} / ${word.senses.length}` : ''}
      </h2>
      {word.image?.kind === 'emoji' ? (
        <img
          src={emojiSrc(word.image.value)}
          alt={word.image.altAz}
          width={112}
          height={112}
          className="size-24 rounded-m bg-tile p-2 md:size-28"
        />
      ) : null}
      <div className="flex flex-col items-center gap-2">
        <p lang="en" className="font-display text-prompt font-semibold text-ink">
          {word.lemma}
        </p>
        <p className="flex flex-wrap items-baseline justify-center gap-x-3">
          <IpaText value={accent === 'uk' ? word.ipa.uk : word.ipa.us} />
          {respell ? <RespellText value={respell} /> : null}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Badge tone="neutral">{POS_AZ[word.pos]}</Badge>
          {word.cognate === 'true' ? <Badge tone="leaf">{t('step.cognate')}</Badge> : null}
        </div>
        <PlayBar text={word.lemma} />
      </div>
      <p lang="az" className="text-title-s font-semibold text-ink">
        {sense.meaningAz.join(', ')}
      </p>
      {sense.examples.slice(0, 2).map((example) => (
        <div key={example.id} className="flex flex-col gap-1">
          <p lang="en" className="text-read text-ink">
            <Highlighted text={example.en} marks={example.highlight ? [example.highlight] : []} />
          </p>
          <p lang="az" className="text-small text-ink-2">
            {example.az}
          </p>
        </div>
      ))}
      {sense.usukNote ? (
        <p lang="az" className="measure text-small text-ink-2">
          {sense.usukNote}
        </p>
      ) : null}
      {word.mnemonic ? (
        <StatusBanner tone="info" title={t('step.mnemonic')} className="w-full text-left">
          <p lang="az">
            <Highlighted text={word.mnemonic.sceneAz} marks={[word.mnemonic.highlight]} />
          </p>
        </StatusBanner>
      ) : null}
      {word.falseFriend ? (
        <div className="flex w-full items-start gap-3 rounded-m bg-saffron-soft p-4 text-left">
          <TriangleAlert
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-ink"
          />
          <div>
            <p className="text-body font-semibold text-ink">{t('step.watchOut')}</p>
            <p lang="az" className="text-body text-ink">
              {word.falseFriend.trapAz} {word.falseFriend.noteAz}
            </p>
          </div>
        </div>
      ) : null}
      {word.noteAz ? (
        <p lang="az" className="measure text-small text-ink-2">
          {word.noteAz}
        </p>
      ) : null}
    </Panel>
  );
}
