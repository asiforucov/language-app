import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import '@/styles/fonts';
import '@/styles/base.css';
import { AudioProvider } from '@/audio/context';
import { flagClip, loadFlaggedKeys } from '@/audio/flags';
import { hqVoice } from '@/audio/hq/hq-instance';
import { ClipFlagProvider } from '@/audio/flag-context';
import { createPackPlayer } from '@/audio/pack-player';
import { createRoutedPlayer } from '@/audio/routed-player';
import { createWebSpeechPlayer } from '@/audio/web-speech';
import { getDatabase } from '@/data/db';
import { DbProvider } from '@/data/db-context';
import { runWeeklySnapshot } from '@/data/snapshot-schedule';
import { useSettingsStore } from '@/data/settings';
import { syncUiPrefs } from '@/data/ui-prefs-sync';
import { registerPwa } from '@/pwa/register';
import { requestPersistence } from '@/pwa/storage';
import { loadDevTools } from './dev-tools';
import { createAppRouter } from './router';
import { syncShell } from './shell-sync';
import { bindUiStore } from './ui-store';

const flagged = new Set<string>();
const system = createWebSpeechPlayer();
const packs = createPackPlayer({
  fallback: system,
  baseUrl: `${import.meta.env.BASE_URL}audio/`,
  skip: (key) => flagged.has(key),
});
const player = createRoutedPlayer({
  packs,
  system,
  hq: hqVoice,
  source: () => useSettingsStore.getState().values.audioSource,
  speed: () => useSettingsStore.getState().values.playbackSpeed,
});

async function start(): Promise<void> {
  const container = document.getElementById('root');
  if (!container) throw new Error('Root element is missing');
  bindUiStore();
  await loadDevTools(window.location.search);
  const opened = await getDatabase();
  for (const key of await loadFlaggedKeys(opened.db)) flagged.add(key);
  createRoot(container).render(
    <StrictMode>
      <DbProvider value={opened}>
        <AudioProvider player={player}>
          <ClipFlagProvider
            flag={async (key) => {
              flagged.add(key);
              await flagClip(opened.db, key);
            }}
          >
            <RouterProvider router={createAppRouter()} />
          </ClipFlagProvider>
        </AudioProvider>
      </DbProvider>
    </StrictMode>,
  );
  await useSettingsStore.getState().init(opened.db);
  await syncShell(opened.db);
  await syncUiPrefs(opened.db);
  await runWeeklySnapshot(opened.db, new Date());
  await registerPwa();
  void requestPersistence();
}

void start();
