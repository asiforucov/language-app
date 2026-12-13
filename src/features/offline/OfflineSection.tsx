import '@/i18n/dict/offline';
import { Download, HardDriveDownload, Share, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUiStore } from '@/app/ui-store';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { ProgressBar } from '@/components/ui/Progress';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { showToast } from '@/components/ui/Toast';
import { content } from '@/data/content-loader';
import { useAsync } from '@/data/use-async';
import { useT } from '@/i18n/use-t';
import { isIos, isStandalone, usePwaStore } from '@/pwa/pwa-store';
import { readStorage, requestPersistence } from '@/pwa/storage';
import { formatBytes } from '@/lib/format';
import { SectionList, SettingRow } from '../settings/SettingRow';
import {
  defaultStorage,
  downloadPlan,
  planState,
  removeCaches,
  type CacheStorageLike,
  type DownloadProgress,
  type PlanState,
} from './offline-cache';
import { loadBaseInput, type BaseInput } from './offline-input';
import { buildPlans, SHARED_PLAN, type OfflinePlan } from './offline-plan';

type AccentMode = 'mine' | 'both';

interface Job {
  planId: string;
  progress: DownloadProgress;
}

interface OfflineSectionProps {
  storage?: CacheStorageLike | null;
  loadInput?: () => Promise<BaseInput>;
  fetcher?: typeof fetch;
}

function InstallRow() {
  const t = useT();
  const event = usePwaStore((state) => state.installEvent);
  const installed = usePwaStore((state) => state.installed);
  const standalone = installed || isStandalone();
  const hint = standalone
    ? t('offline.install.done')
    : event
      ? t('offline.install.hint')
      : isIos()
        ? t('offline.install.ios')
        : t('offline.install.other');
  return (
    <SettingRow id="install" label={t('offline.install')} hint={hint}>
      {!standalone && event ? (
        <div className="md:flex md:justify-end">
          <Button
            icon={<Share size={18} aria-hidden="true" />}
            onClick={() => {
              event.prompt().catch(() => undefined);
            }}
          >
            {t('offline.install.button')}
          </Button>
        </div>
      ) : null}
    </SettingRow>
  );
}

function UpdateRow() {
  const t = useT();
  const needRefresh = usePwaStore((state) => state.needRefresh);
  const update = usePwaStore((state) => state.update);
  return (
    <SettingRow
      id="update"
      label={t('offline.update')}
      hint={needRefresh ? t('offline.update.ready') : t('offline.update.none')}
    >
      {needRefresh && update ? (
        <div className="md:flex md:justify-end">
          <Button
            onClick={() => {
              update().catch(() => undefined);
            }}
          >
            {t('offline.update.button')}
          </Button>
        </div>
      ) : null}
    </SettingRow>
  );
}

function StorageRow() {
  const t = useT();
  const [tick, setTick] = useState(0);
  const [denied, setDenied] = useState(false);
  const loaded = useAsync(readStorage, [tick]);
  const info = loaded.status === 'ready' ? loaded.data : null;
  const hint =
    info?.usage != null && info.quota != null
      ? t('offline.storage.used', {
          used: formatBytes(info.usage),
          quota: formatBytes(info.quota),
        })
      : t('offline.storage.unknown');
  return (
    <>
      <SettingRow id="storage" label={t('offline.storage')} hint={hint}>
        {info?.usage != null && info.quota != null && info.quota > 0 ? (
          <ProgressBar
            label={t('offline.storage')}
            value={info.usage}
            max={info.quota}
            tone="indigo"
          />
        ) : null}
      </SettingRow>
      {info?.persisted !== null && info !== null ? (
        <SettingRow
          id="persist"
          label={t('offline.persist')}
          hint={
            info.persisted
              ? t('offline.persist.done')
              : denied
                ? t('offline.persist.denied')
                : t('offline.persist.hint')
          }
        >
          {!info.persisted ? (
            <div className="md:flex md:justify-end">
              <Button
                variant="secondary"
                icon={<ShieldCheck size={18} aria-hidden="true" />}
                onClick={() => {
                  requestPersistence()
                    .then((granted) => {
                      setDenied(!granted);
                      setTick((value) => value + 1);
                    })
                    .catch(() => undefined);
                }}
              >
                {t('offline.persist.button')}
              </Button>
            </div>
          ) : null}
        </SettingRow>
      ) : null}
    </>
  );
}

const STATE_TONES = { none: 'neutral', partial: 'saffron', full: 'leaf' } as const;

function PlanRow({
  plan,
  state,
  job,
  busy,
  onStart,
  onStop,
}: {
  plan: OfflinePlan;
  state: PlanState | undefined;
  job: Job | null;
  busy: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  const t = useT();
  const title =
    plan.level === null ? t('offline.plan.shared') : t('offline.plan.level', { level: plan.level });
  const hint = plan.level === null ? t('offline.plan.shared.hint') : t('offline.plan.level.hint');
  const running = job?.planId === plan.id;
  const current = state ?? 'none';
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body font-medium text-ink">{title}</p>
          <p className="text-small text-ink-2">{hint}</p>
          <p className="tabular text-small text-ink-2">
            {t('offline.size', { size: formatBytes(plan.bytes) })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={STATE_TONES[current]}>{t(`offline.state.${current}`)}</Badge>
          {running ? (
            <Button variant="secondary" size="sm" onClick={onStop}>
              {t('offline.stop')}
            </Button>
          ) : current === 'full' ? null : (
            <Button
              size="sm"
              disabled={busy}
              icon={<Download size={16} aria-hidden="true" />}
              onClick={onStart}
            >
              {current === 'partial' ? t('offline.finish') : t('offline.download')}
            </Button>
          )}
        </div>
      </div>
      {running && job ? (
        <div className="flex flex-col gap-1.5">
          <ProgressBar
            label={title}
            value={job.progress.done}
            max={Math.max(1, job.progress.total)}
            tone="leaf"
          />
          <p className="tabular text-small text-ink-2" aria-live="polite">
            {t('offline.progress', { done: job.progress.done, total: job.progress.total })}
          </p>
        </div>
      ) : null}
    </li>
  );
}

interface DownloadsProps {
  storage: CacheStorageLike;
  loadInput: () => Promise<BaseInput>;
  fetcher?: typeof fetch;
}

function Downloads({ storage, loadInput, fetcher }: DownloadsProps) {
  const t = useT();
  const accent = useUiStore((state) => state.accent);
  const [mode, setMode] = useState<AccentMode>('mine');
  const [tick, setTick] = useState(0);
  const [job, setJob] = useState<Job | null>(null);
  const [states, setStates] = useState<Record<string, PlanState>>({});
  const [removing, setRemoving] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const loaded = useAsync(async () => {
    const base = await loadInput();
    const accents = mode === 'both' ? (['us', 'uk'] as const) : ([accent] as const);
    return buildPlans({ ...base, accents });
  }, [mode, accent]);
  const plans = loaded.status === 'ready' ? loaded.data : null;
  const [shown, setShown] = useState<OfflinePlan[] | null>(null);
  if (plans && plans !== shown) setShown(plans);

  useEffect(() => {
    if (!plans) return undefined;
    let active = true;
    Promise.all(plans.map(async (plan) => [plan.id, await planState(storage, plan)] as const))
      .then((entries) => {
        if (active) setStates(Object.fromEntries(entries));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [plans, storage, tick]);

  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );

  const start = useCallback(
    (plan: OfflinePlan) => {
      const abort = new AbortController();
      controller.current = abort;
      setJob({ planId: plan.id, progress: { done: 0, total: plan.items.length, bytes: 0 } });
      downloadPlan(storage, plan, {
        signal: abort.signal,
        ...(fetcher ? { fetcher } : {}),
        onProgress: (progress) => {
          setJob({ planId: plan.id, progress });
        },
      })
        .then(({ failed }) => {
          showToast(
            failed.length > 0
              ? { tone: 'warning', message: t('offline.failed', { count: failed.length }) }
              : { tone: 'success', message: t('offline.done') },
          );
        })
        .catch(() => {
          showToast({ tone: 'info', message: t('offline.stopped') });
        })
        .finally(() => {
          controller.current = null;
          setJob(null);
          setTick((value) => value + 1);
        });
    },
    [fetcher, storage, t],
  );

  const removeAll = () => {
    removeCaches(storage, ['content', 'audio', 'emoji', 'manifest'])
      .then(() => {
        showToast({ tone: 'success', message: t('offline.remove.done') });
        setTick((value) => value + 1);
      })
      .catch(() => undefined);
  };

  return (
    <>
      <div className="flex flex-col gap-3 py-4">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-body font-medium text-ink">{t('offline.downloads')}</h3>
          <p className="text-small text-ink-2">{t('offline.downloads.hint')}</p>
        </div>
        <div className="flex max-w-sm flex-col gap-1.5">
          <span id="offline-accents" className="text-small font-medium text-ink">
            {t('offline.accents')}
          </span>
          <SegmentedControl
            aria-label={t('offline.accents')}
            fullWidth
            value={mode}
            onValueChange={(value) => {
              setMode(value === 'both' ? 'both' : 'mine');
            }}
            options={[
              { value: 'mine', label: t('offline.accents.mine') },
              { value: 'both', label: t('offline.accents.both') },
            ]}
          />
        </div>
        {loaded.status === 'error' ? (
          <p role="alert" className="text-small text-brick">
            {t('offline.error')}
          </p>
        ) : null}
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {(shown ?? []).map((plan) => (
            <PlanRow
              key={plan.id}
              plan={plan}
              state={states[plan.id]}
              job={job}
              busy={job !== null}
              onStart={() => {
                start(plan);
              }}
              onStop={() => {
                controller.current?.abort();
              }}
            />
          ))}
        </ul>
      </div>
      <SettingRow id="remove" label={t('offline.remove')} hint={t('offline.remove.hint')}>
        <div className="md:flex md:justify-end">
          <Button
            variant="dangerQuiet"
            disabled={job !== null}
            icon={<Trash2 size={18} aria-hidden="true" />}
            onClick={() => {
              setRemoving(true);
            }}
          >
            {t('offline.remove.button')}
          </Button>
        </div>
      </SettingRow>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={t('offline.remove.title')}
        description={t('offline.remove.body')}
        confirmLabel={t('offline.remove.button')}
        cancelLabel={t('action.cancel')}
        onConfirm={removeAll}
        tone="danger"
      />
    </>
  );
}

export function OfflineSection({
  storage = defaultStorage(),
  loadInput,
  fetcher,
}: OfflineSectionProps) {
  const t = useT();
  const load = loadInput ?? (() => loadBaseInput(content, import.meta.env.BASE_URL));
  return (
    <SectionList>
      <InstallRow />
      <UpdateRow />
      <StorageRow />
      {storage ? (
        <Downloads storage={storage} loadInput={load} {...(fetcher ? { fetcher } : {})} />
      ) : (
        <div className="flex items-center gap-3 py-4 text-small text-ink-2">
          <HardDriveDownload size={20} aria-hidden="true" />
          <p>{t('offline.unsupported')}</p>
        </div>
      )}
    </SectionList>
  );
}

export { SHARED_PLAN };
