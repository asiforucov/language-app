import { Panel } from '@/components/ui/Panel';
import { Badge } from '@/components/ui/Badge';
import { useT } from '@/i18n/use-t';
import { useLessonEnv } from '../lesson-env';

const KIND_KEYS = {
  culture: 'step.note.culture',
  fun: 'step.note.fun',
  usuk: 'step.note.usuk',
  break: 'step.note.break',
} as const;

export function NoteStep({ noteId }: { noteId: string }) {
  const t = useT();
  const { ctx } = useLessonEnv();
  const note = ctx.notes.find((candidate) => candidate.id === noteId);
  if (!note) return null;
  return (
    <Panel variant="stage" padding="lg" className="flex flex-col items-start gap-4 text-left">
      <Badge tone="saffron">{t(KIND_KEYS[note.kind])}</Badge>
      <h2 lang="az" className="font-display text-title-s font-semibold text-ink">
        {note.titleAz}
      </h2>
      <p lang="az" className="text-read text-ink">
        {note.textAz}
      </p>
    </Panel>
  );
}
