import '@/i18n/dict/stats';
import { useShellStore } from '@/app/shell-store';
import { useUiStore } from '@/app/ui-store';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/Progress';
import { levelProgress, rankIndex } from '@/engine/xp';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';

const RANKS: readonly DictKey[] = ['rank.0', 'rank.1', 'rank.2', 'rank.3', 'rank.4', 'rank.5'];

export function ProfileCard() {
  const t = useT();
  const quiet = useUiStore((state) => state.quiet);
  const xp = useShellStore((state) => state.xp);
  const streak = useShellStore((state) => state.streakDays);
  if (quiet) return null;
  const progress = levelProgress(xp);
  const rank = t(RANKS[rankIndex(progress.level)] ?? 'rank.0');
  return (
    <Panel variant="stage" padding="lg" className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="flex flex-col gap-1">
          <p className="font-display text-title font-semibold text-ink">{rank}</p>
          <p className="tabular text-small text-ink-2">
            {t('stats.rank', { level: progress.level, rank })}
          </p>
        </div>
        <p className="tabular text-read text-ink-2">
          {t('stats.fact.streak')}: <span className="font-semibold text-ink">{streak}</span>
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <ProgressBar
          value={progress.into}
          max={progress.needed}
          label={t('stats.fact.xp')}
          tone="saffron"
        />
        <p className="tabular text-small text-ink-2">
          {t('stats.fact.xp.next', { left: progress.needed - progress.into })}
        </p>
      </div>
    </Panel>
  );
}
