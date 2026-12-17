// The app's side of working offline and being installed: registers the service worker (src/sw.ts),
// notices when a new build is waiting and lets the user switch to it, and keeps the browser's
// offer to install the app for a button in the settings.
import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const notify = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The service worker of a newer build, installed and waiting for the pages of the old one to let go. */
let waiting: ServiceWorker | null = null;

const setWaiting = (sw: ServiceWorker | null) => {
  waiting = sw;
  notify();
};

/**
 * Registers the service worker in a production build. A new build is noticed when the browser
 * checks for one (on each visit, and here also each time the app comes back into view): its
 * worker installs beside the running one and waits, so that the open page keeps all of its files
 * until the user chooses to update.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  // Whether this page was served by a worker. The first worker ever takes the page over as well,
  // and that is no reason to reload it.
  const hadController = serviceWorker.controller !== null;
  serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) location.reload();
  });
  void serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .then((reg) => {
      const watch = (sw: ServiceWorker | null) => {
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && serviceWorker.controller) setWaiting(sw);
        });
      };
      if (reg.waiting && serviceWorker.controller) setWaiting(reg.waiting);
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update();
      });
    })
    .catch((err: unknown) => console.warn('Service worker not registered', err));
}

/** Whether a newer build is ready. `applyUpdate` switches to it, which reloads the page. */
export const useUpdateReady = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => waiting !== null,
    () => false,
  );

export function applyUpdate() {
  // The worker activates, takes over every open page of the app, and each of them reloads
  // (see `controllerchange` above). Everything the user typed is already in localStorage.
  waiting?.postMessage({ type: 'SKIP_WAITING' });
}

/** The event Chromium-based browsers fire when the app may be installed; not in the DOM typings. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let installPrompt: BeforeInstallPromptEvent | null = null;
// Other browsers (Safari, Firefox) have no event and offer the installation in their own menus.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e as BeforeInstallPromptEvent;
  notify();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  notify();
});

/** Whether the browser offers to install the app right now. `install` opens its prompt. */
export const useCanInstall = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => installPrompt !== null,
    () => false,
  );

export async function install() {
  const prompt = installPrompt;
  if (!prompt) return;
  // The event can be used once; Chromium fires a new one if the user turns the prompt down.
  installPrompt = null;
  notify();
  await prompt.prompt();
}

/** Whether the app runs as an installed app, in a window of its own, rather than in a browser tab. */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches;
