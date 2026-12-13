import '@/i18n/dict/stats';
import { CircleHelp } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/Popover';
import { useT } from '@/i18n/use-t';

export function Explain({ text }: { text: string }) {
  const t = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton label={t('stats.explain')} icon={CircleHelp} size="sm" tooltip={false} />
      </PopoverTrigger>
      <PopoverContent showClose className="w-80 pr-9">
        <p className="text-small text-ink">{text}</p>
      </PopoverContent>
    </Popover>
  );
}
