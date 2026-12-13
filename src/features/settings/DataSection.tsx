import '@/i18n/dict/settings';
import { Download, FileDown, FileUp, History, Trash2 } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { RadioCards } from '@/components/ui/RadioCards';
import { Select } from '@/components/ui/Select';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { buildAnkiRows, ankiFileName, toAnkiCsv } from '@/data/anki';
import { restoreSnapshot, type ImportMode } from '@/data/backup';
import { downloadBackup } from '@/data/backup-download';
import { useDatabase } from '@/data/db-context';
import { applyImport, inspectBackup, type Inspected } from '@/data/import-flow';
import { resetAllData } from '@/data/reset';
import { useSettingsStore } from '@/data/settings';
import { useReload } from '@/data/use-reload';
import type { DictKey } from '@/i18n/dictionary';
import { useT } from '@/i18n/use-t';
import { STORAGE_KEY } from '@/app/ui-store';
import { downloadText } from '@/lib/download';
import { formatBytes, formatLocalDateTime } from '@/lib/format';
import { formatDateAz } from '@/lib/datetime';
import { SectionList, SettingRow } from './SettingRow';
import { useSaveSetting, withCurrent } from './use-save-setting';

type Ready = Extract<Inspected, { ok: true }>;

type Stage =
  | { kind: 'idle' }
  | { kind: 'error'; message: DictKey; count: number; retry: string | null }
  | { kind: 'preview'; inspected: Ready; text: string };

const REMINDER_DAYS = [7, 14, 30, 60, 90];

const TABLE_LABELS: Record<string, DictKey> = {
  cards: 'settings.table.cards',
  customItems: 'settings.table.customItems',
  reviewLogs: 'settings.table.reviewLogs',
  unitProgress: 'settings.table.unitProgress',
  xpLedger: 'settings.table.xpLedger',
};

interface DataSectionProps {
  onRestored?: () => void;
  onReset?: () => void;
}

function reload(): void {
  window.location.reload();
}

function afterReset(): void {
  window.location.assign('/');
}

function ExportBlock() {
  const t = useT();
  const { db } = useDatabase();
  const last = useSettingsStore((state) => state.values.lastBackupAt);
  const [busy, setBusy] = useState(false);
  const run = () => {
    setBusy(true);
    downloadBackup(db)
      .then(async (name) => {
        await useSettingsStore.getState().init(db);
        showToast({ tone: 'success', message: t('settings.data.exported', { name }) });
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('settings.saveFailed') });
      })
      .finally(() => {
        setBusy(false);
      });
  };
  return (
    <SettingRow id="export" label={t('settings.data.export')} hint={t('settings.data.export.hint')}>
      <div className="flex flex-col gap-2 md:items-end">
        <Button
          variant="secondary"
          loading={busy}
          icon={<Download size={18} aria-hidden="true" />}
          onClick={run}
        >
          {t('settings.data.export.button')}
        </Button>
        <p className="text-small text-ink-2" aria-live="polite">
          {last
            ? t('settings.data.status', { date: formatDateAz(last) })
            : t('settings.data.never')}
        </p>
      </div>
    </SettingRow>
  );
}

function PreviewTable({ inspected }: { inspected: Ready }) {
  const t = useT();
  const named = inspected.preview.filter((entry) => TABLE_LABELS[entry.table] !== undefined);
  const others = inspected.preview.filter((entry) => TABLE_LABELS[entry.table] === undefined);
  const otherIn = others.reduce((sum, entry) => sum + entry.incoming, 0);
  const otherOn = others.reduce((sum, entry) => sum + entry.existing, 0);
  const rows = [
    ...named.map((entry) => ({
      key: entry.table,
      label: t(TABLE_LABELS[entry.table] ?? 'settings.preview.other'),
      incoming: entry.incoming,
      existing: entry.existing,
    })),
    ...(otherIn + otherOn > 0
      ? [{ key: 'other', label: t('settings.preview.other'), incoming: otherIn, existing: otherOn }]
      : []),
  ];
  return (
    <table className="w-full border-collapse text-small">
      <caption className="sr-only">{t('settings.preview.title')}</caption>
      <thead>
        <tr className="text-left text-ink-2">
          <th scope="col" className="py-1.5 pr-3 font-medium" />
          <th scope="col" className="py-1.5 pr-3 text-right font-medium">
            {t('settings.preview.inFile')}
          </th>
          <th scope="col" className="py-1.5 text-right font-medium">
            {t('settings.preview.onDevice')}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-t border-line">
            <th scope="row" className="py-1.5 pr-3 text-left font-normal text-ink">
              {row.label}
            </th>
            <td className="tabular py-1.5 pr-3 text-right text-ink">{row.incoming}</td>
            <td className="tabular py-1.5 text-right text-ink">{row.existing}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ImportBlock({ onRestored }: { onRestored: () => void }) {
  const t = useT();
  const { db } = useDatabase();
  const input = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>({ kind: 'idle' });
  const [mode, setMode] = useState<ImportMode>('merge');
  const [busy, setBusy] = useState(false);

  const read = async (text: string, skipInvalid: boolean) => {
    const result = await inspectBackup(db, text, skipInvalid);
    if (result.ok) {
      setMode('merge');
      setStage({ kind: 'preview', inspected: result, text });
      return;
    }
    const message: DictKey =
      result.code === 'not-json'
        ? 'settings.import.notJson'
        : result.code === 'not-backup'
          ? 'settings.import.notBackup'
          : result.code === 'too-new'
            ? 'settings.import.tooNew'
            : 'settings.import.invalid';
    setStage({
      kind: 'error',
      message,
      count: result.problems.length,
      retry: result.code === 'invalid-rows' ? text : null,
    });
  };

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    file
      .text()
      .then((text) => read(text, false))
      .catch(() => {
        setStage({ kind: 'error', message: 'settings.import.notJson', count: 0, retry: null });
      });
  };

  const confirm = () => {
    if (stage.kind !== 'preview') return;
    setBusy(true);
    applyImport(db, stage.inspected.backup, mode, new Date())
      .then(() => {
        setStage({ kind: 'idle' });
        showToast({ tone: 'success', message: t('settings.import.done') });
        onRestored();
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('settings.import.failed') });
      })
      .finally(() => {
        setBusy(false);
      });
  };

  const preview = stage.kind === 'preview' ? stage.inspected : null;
  return (
    <SettingRow id="import" label={t('settings.data.import')} hint={t('settings.data.import.hint')}>
      <div className="flex flex-col gap-2 md:items-end">
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={onFile} />
        <Button
          variant="secondary"
          icon={<FileUp size={18} aria-hidden="true" />}
          onClick={() => {
            input.current?.click();
          }}
        >
          {t('settings.data.import.button')}
        </Button>
        {stage.kind === 'error' ? (
          <div role="alert" className="flex flex-col gap-2 text-small text-brick md:items-end">
            <p lang="az" className="measure">
              {t(stage.message, { count: stage.count })}
            </p>
            {stage.retry !== null ? (
              <Button
                variant="tertiary"
                size="sm"
                onClick={() => {
                  if (stage.retry !== null) read(stage.retry, true).catch(() => undefined);
                }}
              >
                {t('settings.import.skip')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      <Dialog
        open={preview !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setStage({ kind: 'idle' });
        }}
        title={t('settings.preview.title')}
        description={
          preview ? t('settings.preview.date', { date: formatDateAz(preview.exportedAt) }) : ''
        }
        className="max-w-lg"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setStage({ kind: 'idle' });
              }}
            >
              {t('action.cancel')}
            </Button>
            <Button loading={busy} onClick={confirm}>
              {t('settings.preview.confirm')}
            </Button>
          </>
        }
      >
        {preview ? (
          <div className="flex flex-col gap-4">
            {preview.migratedFrom !== null ? (
              <p className="text-small text-ink-2">{t('settings.preview.migrated')}</p>
            ) : null}
            {preview.skipped.length > 0 ? (
              <p className="text-small text-ink-2">
                {t('settings.preview.skipped', { count: preview.skipped.length })}
              </p>
            ) : null}
            <PreviewTable inspected={preview} />
            <div className="flex flex-col gap-2">
              <p id="import-mode" className="text-small font-medium text-ink">
                {t('settings.preview.mode')}
              </p>
              <RadioCards
                aria-labelledby="import-mode"
                value={mode}
                onValueChange={(value) => {
                  setMode(value === 'replace' ? 'replace' : 'merge');
                }}
                options={[
                  {
                    value: 'merge',
                    label: t('settings.mode.merge'),
                    description: t('settings.mode.merge.hint'),
                  },
                  {
                    value: 'replace',
                    label: t('settings.mode.replace'),
                    description: t('settings.mode.replace.hint'),
                  },
                ]}
              />
            </div>
            <p className="text-small text-ink-2">{t('settings.preview.safety')}</p>
          </div>
        ) : null}
      </Dialog>
    </SettingRow>
  );
}

interface SnapshotInfo {
  id: number;
  ts: string;
  size: number;
}

async function loadSnapshotInfo(db: ReturnType<typeof useDatabase>['db']): Promise<SnapshotInfo[]> {
  const rows = await db.snapshots.orderBy('ts').reverse().toArray();
  return rows.flatMap((row) =>
    row.id === undefined ? [] : [{ id: row.id, ts: row.ts, size: row.data.length }],
  );
}

function SnapshotsBlock({ onRestored }: { onRestored: () => void }) {
  const t = useT();
  const { db } = useDatabase();
  const { state } = useReload(() => loadSnapshotInfo(db), [db]);
  const [target, setTarget] = useState<SnapshotInfo | null>(null);
  const items = state.status === 'ready' ? state.data : [];
  const restore = () => {
    if (!target) return;
    restoreSnapshot(db, target.id)
      .then((ok) => {
        setTarget(null);
        if (ok) onRestored();
        else showToast({ tone: 'warning', message: t('settings.snapshots.failed') });
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('settings.snapshots.failed') });
      });
  };
  return (
    <div className="flex flex-col gap-3 py-4">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-body font-medium text-ink">{t('settings.snapshots')}</h3>
        <p className="measure text-small text-ink-2">{t('settings.snapshots.hint')}</p>
      </div>
      {items.length === 0 ? (
        <p className="text-small text-ink-2">{t('settings.snapshots.empty')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-line rounded-m border border-line p-0">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2"
            >
              <span className="tabular text-small text-ink">
                {t('settings.snapshots.item', {
                  date: formatLocalDateTime(item.ts),
                  size: formatBytes(item.size),
                })}
              </span>
              <Button
                variant="tertiary"
                size="sm"
                icon={<History size={16} aria-hidden="true" />}
                onClick={() => {
                  setTarget(item);
                }}
              >
                {t('settings.snapshots.restore')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={t('settings.snapshots.confirmTitle')}
        description={t('settings.snapshots.confirmBody', {
          date: target ? formatLocalDateTime(target.ts) : '',
        })}
        confirmLabel={t('settings.snapshots.confirm')}
        cancelLabel={t('action.cancel')}
        onConfirm={restore}
      />
    </div>
  );
}

function AnkiBlock() {
  const t = useT();
  const { db } = useDatabase();
  const [busy, setBusy] = useState(false);
  const run = () => {
    setBusy(true);
    const now = new Date();
    buildAnkiRows(db, content)
      .then((rows) => {
        if (rows.length === 0) {
          showToast({ tone: 'info', message: t('settings.anki.none') });
          return;
        }
        downloadText(ankiFileName(now), toAnkiCsv(rows), 'text/csv');
        showToast({ tone: 'success', message: t('settings.anki.done', { count: rows.length }) });
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('settings.saveFailed') });
      })
      .finally(() => {
        setBusy(false);
      });
  };
  return (
    <SettingRow id="anki" label={t('settings.anki')} hint={t('settings.anki.hint')}>
      <div className="md:flex md:justify-end">
        <Button
          variant="secondary"
          loading={busy}
          icon={<FileDown size={18} aria-hidden="true" />}
          onClick={run}
        >
          {t('settings.anki.button')}
        </Button>
      </div>
    </SettingRow>
  );
}

function EveryRow() {
  const t = useT();
  const save = useSaveSetting();
  const days = useSettingsStore((state) => state.values.backupReminderDays);
  return (
    <SettingRow
      id="backup-every"
      label={t('settings.backupEvery')}
      hint={t('settings.backupEvery.hint')}
    >
      <Select
        aria-label={t('settings.backupEvery')}
        value={String(days)}
        onValueChange={(value) => {
          save('backupReminderDays', Number(value));
        }}
        options={withCurrent(REMINDER_DAYS, days).map((count) => ({
          value: String(count),
          label: t('settings.days', { count }),
        }))}
      />
    </SettingRow>
  );
}

function ResetBlock({ onReset }: { onReset: () => void }) {
  const t = useT();
  const { db } = useDatabase();
  const [open, setOpen] = useState(false);
  const run = () => {
    resetAllData(db)
      .then(() => {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          return;
        }
      })
      .then(() => {
        showToast({ tone: 'success', message: t('settings.reset.done') });
        onReset();
      })
      .catch(() => {
        showToast({ tone: 'warning', message: t('settings.saveFailed') });
      });
  };
  return (
    <SettingRow id="reset" label={t('settings.reset')} hint={t('settings.reset.hint')}>
      <div className="md:flex md:justify-end">
        <Button
          variant="danger"
          icon={<Trash2 size={18} aria-hidden="true" />}
          onClick={() => {
            setOpen(true);
          }}
        >
          {t('settings.reset.button')}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        tone="danger"
        title={t('settings.reset.title')}
        description={t('settings.reset.body')}
        confirmLabel={t('settings.reset.confirm')}
        cancelLabel={t('action.cancel')}
        typeToConfirm={t('settings.reset.word')}
        typeToConfirmLabel={t('settings.reset.label')}
        onConfirm={run}
      />
    </SettingRow>
  );
}

export function DataSection({ onRestored = reload, onReset = afterReset }: DataSectionProps) {
  return (
    <SectionList>
      <ExportBlock />
      <ImportBlock onRestored={onRestored} />
      <SnapshotsBlock onRestored={onRestored} />
      <AnkiBlock />
      <EveryRow />
      <ResetBlock onReset={onReset} />
    </SectionList>
  );
}
