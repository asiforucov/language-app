import { useMemo } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { KeyHint } from '@/components/ui/Kbd';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import type { ShortcutDef } from './shortcuts';

interface ShortcutHelpProps {
  items: readonly ShortcutDef[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShortcutHelp({ items, open, onOpenChange }: ShortcutHelpProps) {
  const t = useT();
  const groups = useMemo(() => {
    const byGroup = new Map<DictKey, Map<DictKey, string[]>>();
    for (const item of items) {
      const labels = byGroup.get(item.group) ?? new Map<DictKey, string[]>();
      labels.set(item.label, [...(labels.get(item.label) ?? []), item.combo]);
      byGroup.set(item.group, labels);
    }
    return [...byGroup.entries()].map(([group, labels]) => ({
      group,
      rows: [...labels.entries()].map(([label, combos]) => ({ label, combos })),
    }));
  }, [items]);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('shortcuts.title')}
      description={t('shortcuts.hint')}
    >
      <div className="flex flex-col gap-5">
        {groups.map(({ group, rows }) => (
          <section key={group} aria-labelledby={`shortcut-group-${group}`}>
            <h3 id={`shortcut-group-${group}`} className="mb-2 text-small font-semibold text-ink-2">
              {t(group)}
            </h3>
            <ul className="flex flex-col divide-y divide-line">
              {rows.map((row) => (
                <li key={row.label} className="flex items-center justify-between gap-4 py-2">
                  <span className="text-body text-ink">{t(row.label)}</span>
                  <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                    {row.combos.map((combo, index) => (
                      <span key={combo} className="inline-flex items-center gap-2">
                        {index > 0 ? (
                          <span className="text-caption text-ink-3">{t('shortcuts.or')}</span>
                        ) : null}
                        <KeyHint combo={combo} />
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
