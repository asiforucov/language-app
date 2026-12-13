import { usePwaStore, type InstallPromptEvent } from './pwa-store';

export async function registerPwa(): Promise<void> {
  const store = usePwaStore.getState();
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    store.setInstallEvent(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    store.markInstalled();
  });
  if (!('serviceWorker' in navigator)) return;
  const { registerSW } = await import('virtual:pwa-register');
  const update = registerSW({
    onNeedRefresh() {
      store.markNeedRefresh(() => update(true));
    },
    onOfflineReady() {
      store.markOfflineReady();
    },
    onRegisterError() {
      return;
    },
  });
}
