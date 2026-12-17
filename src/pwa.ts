// The app's side of working offline and being installed: registers the service worker (src/sw.ts),
// reloads the page when a new build has taken over, and keeps the browser's offer to install the
// app for a button in the settings.
import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const notify = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/**
 * Registers the service worker in a production build. A new build is noticed when the browser
 * checks for one (on each visit, and here also each time the app comes back into view), so
 * updates arrive while the app is being opened rather than in the middle of planning. The new
 * worker fills its own cache, takes over and drops the old one, and every open page reloads, so
 * that none keeps running an old build whose files are gone.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  // Whether this page was served by a worker. The first worker ever takes the page over as well,
  // and that is no reason to reload it.
  const hadController = serviceWorker.controller !== null;
  serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    // A number field commits what was typed when it loses the focus; everything else is already
    // in localStorage.
    (document.activeElement as HTMLElement | null)?.blur?.();
    location.reload();
  });
  void serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update();
      });
    })
    .catch((err: unknown) => console.warn('Service worker not registered', err));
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
