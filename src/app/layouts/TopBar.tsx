import { Search } from 'lucide-react';
import { NarMark } from '@/components/brand/NarMark';
import { Badge } from '@/components/ui/Badge';
import { IconButton } from '@/components/ui/IconButton';
import { KeyHint } from '@/components/ui/Kbd';
import { usePaletteStore } from '@/features/search/palette-store';
import { useT } from '@/i18n/use-t';
import { useShellStore } from '../shell-store';

export function TopBar() {
  const t = useT();
  const level = useShellStore((state) => state.level);
  const setOpen = usePaletteStore((state) => state.setOpen);
  const openPalette = () => {
    setOpen(true);
  };
  return (
    <div className="sticky top-0 z-(--z-nav) flex h-(--topbar-h) items-center gap-3 border-b border-line bg-paper px-4 md:px-8 lg:border-b-0 print:hidden">
      <div className="flex items-center gap-2 text-ink lg:hidden">
        <NarMark size={28} className="shrink-0" />
        <span className="font-display text-body font-semibold">NarEnglish</span>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <Badge tone="indigo" className="font-bold" aria-label={t('shell.levelBadge', { level })}>
          {level}
        </Badge>
        <IconButton
          label={t('shell.search')}
          icon={Search}
          onClick={openPalette}
          className="lg:hidden"
        />
        <button
          type="button"
          onClick={openPalette}
          className="hidden min-h-9 w-64 items-center gap-2 rounded-s border border-line-strong bg-paper px-3 text-small text-ink-2 transition-colors fast hover:bg-mist lg:flex"
        >
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className="flex-1 text-left">{t('shell.search')}</span>
          <KeyHint combo="mod+k" />
        </button>
      </div>
    </div>
  );
}
