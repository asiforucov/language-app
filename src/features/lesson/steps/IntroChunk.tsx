import { Badge } from '@/components/ui/Badge';
import { Panel } from '@/components/ui/Panel';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/cn';
import { useLessonEnv } from '../lesson-env';
import { useAutoplay } from '../playback';
import { PlayBar } from '../PlayBar';
import { Highlighted } from './Highlighted';

interface IntroChunkProps {
  itemId: string;
}

export function IntroChunk({ itemId }: IntroChunkProps) {
  const t = useT();
  const { ctx } = useLessonEnv();
  const chunk = ctx.chunks.get(itemId);
  useAutoplay(chunk?.text ?? null);
  if (!chunk) return null;
  return (
    <Panel variant="stage" padding="lg" className="flex flex-col items-center gap-5 text-center">
      <h2 className="text-small font-medium text-ink-2">{t('step.newChunk')}</h2>
      <div className="flex flex-col items-center gap-2">
        <p
          lang="en"
          className={cn(
            'font-display font-semibold text-ink',
            chunk.text.length > 22 ? 'text-title-l' : 'text-prompt',
          )}
        >
          {chunk.text}
        </p>
        {chunk.ipaHint ? <p className="text-small text-ink-2">{chunk.ipaHint}</p> : null}
        <PlayBar text={chunk.text.replace(/\.\.\.|…/g, ' ')} />
      </div>
      <p lang="az" className="text-title-s font-semibold text-ink">
        {chunk.meaningAz}
      </p>
      {chunk.register !== 'neutral' ? <Badge tone="neutral">{chunk.register}</Badge> : null}
      {chunk.slots && chunk.slots.length > 0 ? (
        <div className="flex w-full flex-col gap-2 text-left">
          {chunk.slots.map((slot) => (
            <div key={slot.name} className="flex flex-wrap items-center gap-2">
              <span lang="en" className="text-small font-medium text-ink-2">
                {slot.name}
              </span>
              {slot.examples.map((example) => (
                <span
                  key={example}
                  lang="en"
                  className="rounded-full bg-saffron-soft px-3 py-1 text-small text-ink"
                >
                  {example}
                </span>
              ))}
            </div>
          ))}
        </div>
      ) : null}
      {chunk.examples.slice(0, 2).map((example) => (
        <div key={example.id} className="flex flex-col gap-1">
          <p lang="en" className="text-read text-ink">
            <Highlighted text={example.en} marks={example.highlight ? [example.highlight] : []} />
          </p>
          <p lang="az" className="text-small text-ink-2">
            {example.az}
          </p>
        </div>
      ))}
    </Panel>
  );
}
