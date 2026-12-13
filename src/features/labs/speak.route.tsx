import '@/i18n/dict/labs';
import { Drama, EyeOff, Repeat2, Timer } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { content } from '@/data/content-loader';
import { useDatabase } from '@/data/db-context';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { DialoguePick } from './DialoguePick';
import { loadLabTexts, type LabTexts } from './lab-data';
import { LabTabs } from './LabTabs';

interface ToolProps {
  title: string;
  body: string;
  icon: ReactNode;
  lead?: boolean;
  ready: boolean;
  to: string;
  children?: ReactNode;
}

function Tool({ title, body, icon, lead = false, ready, to, children }: ToolProps) {
  const t = useT();
  return (
    <Panel
      variant={lead ? 'stage' : 'plain'}
      padding={lead ? 'lg' : 'md'}
      className={lead ? 'flex flex-col gap-5 lg:col-span-2' : 'flex flex-col gap-4'}
    >
      <header className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo-soft text-indigo"
        >
          {icon}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-display text-title-s font-semibold text-ink">{title}</h2>
          <p className="measure text-read text-ink-2">{body}</p>
        </div>
      </header>
      {children}
      <div className="flex flex-col items-start gap-2">
        {ready ? (
          <Button asChild variant={lead ? 'primary' : 'secondary'}>
            <Link to={to}>{t('labs.start')}</Link>
          </Button>
        ) : (
          <>
            <p className="text-small text-ink-2">{t('labs.notReady')}</p>
            <Button asChild variant="secondary">
              <Link to="/today">{t('labs.toLesson')}</Link>
            </Button>
          </>
        )}
      </div>
    </Panel>
  );
}

function Tools({ texts }: { texts: LabTexts }) {
  const t = useT();
  const [role, setRole] = useState('');
  const [repeat, setRepeat] = useState('');
  const roleOptions = texts.dialogues.filter((dialogue) => dialogue.roleplay !== undefined);
  const roleId = roleOptions.some((dialogue) => dialogue.id === role)
    ? role
    : (roleOptions[0]?.id ?? '');
  const repeatId = texts.dialogues.some((dialogue) => dialogue.id === repeat)
    ? repeat
    : (texts.dialogues[0]?.id ?? '');
  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
      <Tool
        lead
        title={t('labs.speak.roleplay')}
        body={t('labs.speak.roleplayBody')}
        icon={<Drama size={22} />}
        ready={roleOptions.length > 0}
        to={`/practice/speak/roleplay?kind=${roleId}`}
      >
        <DialoguePick texts={texts} value={role} onChange={setRole} roleOnly />
      </Tool>
      <Tool
        title={t('labs.speak.say')}
        body={t('labs.speak.sayBody')}
        icon={<EyeOff size={22} />}
        ready={texts.chunks.length > 0}
        to="/practice/speak/say"
      />
      <Tool
        title={t('labs.speak.talk')}
        body={t('labs.speak.talkBody')}
        icon={<Timer size={22} />}
        ready={texts.pool.some((exercise) => exercise.type === 'timed-talk')}
        to="/practice/speak/talk"
      />
      <Tool
        title={t('labs.speak.shadow')}
        body={t('labs.speak.shadowBody')}
        icon={<Repeat2 size={22} />}
        ready={texts.dialogues.length > 0}
        to={`/practice/speak/shadow?kind=${repeatId}`}
      >
        <DialoguePick texts={texts} value={repeat} onChange={setRepeat} roleOnly={false} />
      </Tool>
    </div>
  );
}

export function Component() {
  const t = useT();
  const { db } = useDatabase();
  const loaded = useAsync(() => loadLabTexts(db, content, { open: true }), [db]);
  return (
    <>
      <PageHeader title={t('nav.speak')} description={t('labs.speak.lead')} />
      <LabTabs />
      {loaded.status === 'ready' ? (
        <Tools texts={loaded.data} />
      ) : (
        <div className="grid max-w-5xl gap-4 lg:grid-cols-2" aria-busy="true">
          <Skeleton className="h-56 w-full lg:col-span-2" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}
    </>
  );
}
