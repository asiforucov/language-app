import '@/i18n/dict/course';
import { NotebookPen } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { useT } from '@/i18n/use-t';
import { NoteEditor } from '../words/NoteEditor';

interface LineNoteProps {
  targetId: string;
  children?: ReactNode;
}

export function LineNote({ targetId, children }: LineNoteProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-end gap-1">
        {children}
        <IconButton
          label={t('story.note')}
          icon={NotebookPen}
          size="sm"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => {
            setOpen((value) => !value);
          }}
        />
      </div>
      {open ? (
        <div id={panel}>
          <NoteEditor itemId={targetId} />
        </div>
      ) : null}
    </div>
  );
}
