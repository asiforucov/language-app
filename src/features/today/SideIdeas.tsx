import '@/i18n/dict/labs';
import '@/i18n/dict/lesson';
import '@/i18n/dict/media';
import '@/i18n/dict/stats';
import '@/i18n/dict/today';
import { BookOpen, ExternalLink, Globe, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { monthNameAz } from '@/lib/datetime';
import type { SideMedia, SidePace, SideStory, TodaySide } from './today-side';
import type { RealEnglish } from './real-english';

const TYPE_KEYS: Record<SideMedia['type'], DictKey> = {
  'youtube-channel': 'media.type.youtube-channel',
  'youtube-search': 'media.type.youtube-search',
  film: 'media.type.film',
  series: 'media.type.series',
  podcast: 'media.type.podcast',
  game: 'media.type.game',
  song: 'media.type.song',
  website: 'media.type.website',
  tool: 'media.type.tool',
  book: 'media.type.book',
};

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 py-3 first:pt-0 last:pb-0">
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-full bg-mist text-ink-2"
      >
        <Icon size={18} />
      </span>
      <div className="flex min-w-0 flex-col items-start gap-1">
        <h3 className="text-small font-medium text-ink-2">{label}</h3>
        {children}
      </div>
    </li>
  );
}

function StoryRow({ story }: { story: SideStory }) {
  const t = useT();
  return (
    <Row icon={BookOpen} label={t('today.side.story')}>
      <p className="flex flex-wrap items-center gap-x-2 text-read font-medium text-ink">
        <span lang="az">{story.titleAz}</span>
        <Badge tone="neutral">{t('today.side.episode', { number: story.episode })}</Badge>
      </p>
      <p lang="en" className="text-small text-ink-2">
        {story.titleEn}
      </p>
      <Button asChild variant="tertiary" size="sm">
        <Link to={`/lab/read/${story.id}`} aria-label={`${t('labs.read.open')}: ${story.titleAz}`}>
          {t('labs.read.open')}
        </Link>
      </Button>
    </Row>
  );
}

function MediaRow({ media }: { media: SideMedia }) {
  const t = useT();
  const facts = [
    t(TYPE_KEYS[media.type]),
    ...(media.creator ? [media.creator] : []),
    ...(media.minutes ? [t('course.minutes', { minutes: Math.round(media.minutes) })] : []),
  ];
  return (
    <Row icon={Sparkles} label={t('today.side.media')}>
      <p className="text-read font-medium text-ink">{media.title}</p>
      <p className="text-small text-ink-2">{facts.join(', ')}</p>
      <Button asChild variant="tertiary" size="sm">
        <a
          href={media.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${t('media.open')}: ${media.title}`}
        >
          {t('media.open')}
          <ExternalLink size={16} aria-hidden="true" />
        </a>
      </Button>
    </Row>
  );
}

function PaceRow({ pace }: { pace: SidePace }) {
  const t = useT();
  const month = `${pace.date.slice(0, 4)} ${monthNameAz(Number(pace.date.slice(5, 7)))}`;
  return (
    <Row icon={TrendingUp} label={t('stats.pace.title')}>
      <p className="text-read font-medium text-ink">
        {t('stats.pace.date', { level: pace.next, month })}
      </p>
      <p className="tabular text-small text-ink-2">
        {t('stats.pace.left', { hours: Math.ceil(pace.hoursLeft) })}
      </p>
    </Row>
  );
}

function IdeaRow({ idea }: { idea: RealEnglish }) {
  const t = useT();
  return (
    <Row icon={Globe} label={t('today.side.real')}>
      <p lang="az" className="measure text-read text-ink">
        {t(idea.key)}
      </p>
      {idea.to ? (
        <Button asChild variant="tertiary" size="sm">
          <Link to={idea.to}>{t('nav.media')}</Link>
        </Button>
      ) : null}
    </Row>
  );
}

export function SideIdeas({ side }: { side: TodaySide }) {
  const t = useT();
  const rows = [
    side.story ? <StoryRow key="story" story={side.story} /> : null,
    side.media ? <MediaRow key="media" media={side.media} /> : null,
    side.pace ? <PaceRow key="pace" pace={side.pace} /> : null,
    side.idea ? <IdeaRow key="idea" idea={side.idea} /> : null,
  ].filter((row) => row !== null);
  if (rows.length === 0) return null;
  return (
    <Panel variant="plain" padding="md" className="flex flex-col gap-4">
      <h2 className="text-small font-medium text-ink-2">{t('today.side.title')}</h2>
      <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">{rows}</ul>
    </Panel>
  );
}
