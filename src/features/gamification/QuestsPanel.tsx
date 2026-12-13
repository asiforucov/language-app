import '@/i18n/dict/gami';
import { Check } from 'lucide-react';
import { useUiStore } from '@/app/ui-store';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/Progress';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { loadQuestBoard, type QuestView } from './quests-service';

function QuestRow({ view }: { view: QuestView }) {
  const t = useT();
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-read text-ink">{view.quest.titleAz}</p>
        {view.done ? (
          <span className="flex shrink-0 items-center gap-1 text-small font-medium text-leaf">
            <Check size={16} aria-hidden="true" />
            {t('gami.quests.done')}
          </span>
        ) : (
          <span className="tabular shrink-0 text-small text-ink-2">
            {t('gami.quests.progress', { progress: view.progress, target: view.target })}
          </span>
        )}
      </div>
      <ProgressBar
        value={view.progress}
        max={view.target}
        label={view.quest.titleAz}
        tone={view.done ? 'leaf' : 'indigo'}
      />
      <p className="tabular text-caption text-ink-2">
        {t('gami.quests.reward', { xp: view.quest.xp })}
      </p>
    </li>
  );
}

function Group({ title, views }: { title: string; views: readonly QuestView[] }) {
  if (views.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <h3 className="text-small font-medium text-ink-2">{title}</h3>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {views.map((view) => (
          <QuestRow key={`${view.quest.id}:${view.periodKey}`} view={view} />
        ))}
      </ul>
    </section>
  );
}

export function QuestsPanel() {
  const t = useT();
  const { db } = useDatabase();
  const quiet = useUiStore((state) => state.quiet);
  const board = useAsync(() => loadQuestBoard(db, content, new Date()), [db]);
  if (quiet || board.status !== 'ready') return null;
  if (board.data.daily.length + board.data.weekly.length === 0) return null;
  return (
    <Panel variant="plain" padding="md" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-small font-medium text-ink-2">{t('gami.quests.title')}</h2>
        <p className="text-small text-ink-2">{t('gami.quests.lead')}</p>
      </div>
      <Group title={t('gami.quests.daily')} views={board.data.daily} />
      <Group title={t('gami.quests.weekly')} views={board.data.weekly} />
    </Panel>
  );
}
