import '@/i18n/dict/settings';
import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { HqController } from '@/audio/hq/hq-controller';
import { hqSupported, hqVoice } from '@/audio/hq/hq-instance';
import { useHqStore } from '@/audio/hq/hq-store';
import { HQ_MODEL_BYTES, HQ_SIZE_BYTES } from '@/audio/hq/protocol';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { ProgressBar } from '@/components/ui/Progress';
import { showToast } from '@/components/ui/Toast';
import { useSettingsStore } from '@/data/settings';
import { useT } from '@/i18n/use-t';
import { formatBytes } from '@/lib/format';
import { useSaveSetting } from './use-save-setting';

const TONES: Record<'idle' | 'downloading' | 'ready' | 'error', BadgeTone> = {
  idle: 'neutral',
  downloading: 'saffron',
  ready: 'leaf',
  error: 'brick',
};

interface HqVoiceBlockProps {
  controller?: HqController;
  supported?: boolean;
}

export function HqVoiceBlock({ controller = hqVoice, supported = hqSupported }: HqVoiceBlockProps) {
  const t = useT();
  const status = useHqStore((state) => state.status);
  const loaded = useHqStore((state) => state.loaded);
  const total = useHqStore((state) => state.total);
  const save = useSaveSetting();
  const [removing, setRemoving] = useState(false);
  const size = formatBytes(HQ_SIZE_BYTES);
  const expected = Math.max(total, HQ_MODEL_BYTES);

  const download = () => {
    controller
      .download()
      .then(() => {
        if (!controller.ready()) return;
        save('audioSource', 'hq');
        showToast({ tone: 'success', message: t('settings.hq.done') });
      })
      .catch(() => undefined);
  };

  const remove = () => {
    controller
      .remove()
      .then(() => {
        if (useSettingsStore.getState().values.audioSource === 'hq') save('audioSource', 'packs');
        showToast({ tone: 'info', message: t('settings.hq.removed') });
      })
      .catch(() => undefined);
  };

  return (
    <div className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-body font-medium text-ink">{t('settings.source.hq')}</h3>
          <p className="text-small text-ink-2">
            {supported ? t('settings.hq.hint', { size }) : t('settings.hq.unsupported')}
          </p>
        </div>
        {supported ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={TONES[status]}>{t(`settings.hq.state.${status}`)}</Badge>
            {status === 'downloading' ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  controller.cancel();
                }}
              >
                {t('settings.hq.cancel')}
              </Button>
            ) : status === 'ready' ? (
              <Button
                variant="dangerQuiet"
                size="sm"
                icon={<Trash2 size={16} aria-hidden="true" />}
                onClick={() => {
                  setRemoving(true);
                }}
              >
                {t('settings.hq.remove')}
              </Button>
            ) : (
              <Button size="sm" icon={<Download size={16} aria-hidden="true" />} onClick={download}>
                {status === 'error' ? t('settings.hq.retry') : t('settings.hq.download')}
              </Button>
            )}
          </div>
        ) : null}
      </div>
      {status === 'downloading' ? (
        <div className="flex flex-col gap-1.5">
          <ProgressBar label={t('settings.source.hq')} value={loaded} max={expected} tone="leaf" />
          <p className="tabular text-small text-ink-2">
            {loaded > 0
              ? t('settings.hq.progress', {
                  loaded: formatBytes(loaded),
                  total: formatBytes(expected),
                })
              : t('settings.hq.starting')}
          </p>
        </div>
      ) : null}
      {status === 'error' ? (
        <p role="alert" className="text-small text-brick">
          {t('settings.hq.failed')}
        </p>
      ) : null}
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={t('settings.hq.remove.title')}
        description={t('settings.hq.remove.body', { size })}
        confirmLabel={t('settings.hq.remove')}
        cancelLabel={t('action.cancel')}
        onConfirm={remove}
        tone="danger"
      />
    </div>
  );
}
