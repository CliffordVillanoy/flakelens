import { create } from 'zustand';
import { t } from '../copy';
import { toast, toastSticky } from '../components/Toasts';
import { useStore } from '../data/store';
import { getPref, setPref } from './prefs';
import { reload } from './reload';

// The installable app (DEV-45). The service worker (sw.js, written at build time) precaches the static build files only.
// Nothing here talks to the network: it registers the worker, shows its update and offline-ready toasts, and offers the install.

export { PRECACHE_PREFIX, clearUserCaches } from './userCaches';

// ---- the update flow ----
interface Hooks {
  reload: () => void;
}

function announceUpdate(waiting: ServiceWorker, sw: ServiceWorkerContainer, hooks: Hooks, taking: { now: boolean }) {
  // Asked now, not when the page started: whether results would be lost depends on the state at this moment.
  const { storage, mode } = useStore.getState();
  const loses = storage !== 'ok' && mode === 'user';
  let done = false;
  const apply = () => {
    taking.now = true; // this tab asked for the takeover: it reloads itself, the other tabs are told
    // The worker takes over only on this click, and the page reloads only after it did: old and new files are never mixed.
    sw.addEventListener(
      'controllerchange',
      () => {
        if (done) return;
        done = true;
        hooks.reload();
      },
      { once: true },
    );
    waiting.postMessage({ type: 'SKIP_WAITING' });
  };
  // Results would be lost: only the careful button, in the secondary style. Otherwise Reload is the primary button.
  if (loses) toastSticky(t('pwa.update.storageOff'), undefined, { label: t('pwa.updateAction.anyway'), run: apply });
  else toastSticky(t('pwa.update'), { label: t('pwa.updateAction'), run: apply });
}

/** The new version is in use by another tab: this tab reloads on request. No message to the worker, it is already in control. */
export const toastReload = (hooks: Hooks = { reload: () => reload.now() }) => toastSticky(t('pwa.update'), { label: t('pwa.updateAction'), run: hooks.reload });

/**
 * Watches a registration. A worker that waits shows the update toast. "Works offline" is shown once per install, on the first load
 * that the worker controls (the load after the first visit), when it is true: not on the first visit, which the worker does not control.
 */
export function watchRegistration(reg: ServiceWorkerRegistration, sw: ServiceWorkerContainer, hooks: Hooks = { reload: () => reload.now() }) {
  if (sw.controller && !getPref('offlineReadyShown', false)) {
    setPref('offlineReadyShown', true);
    toast(t('pwa.offlineReady'), 8000);
  }
  const taking = { now: false }; // this tab clicked Reload and is waiting for the worker to take over
  const track = (w: ServiceWorker) =>
    w.addEventListener('statechange', () => {
      if (sw.controller && w.state === 'installed') announceUpdate(w, sw, hooks, taking); // an old worker is in control: this one waits for consent
    });
  if (reg.waiting && sw.controller) announceUpdate(reg.waiting, sw, hooks, taking);
  // Another tab let the new worker take over: this tab's build files are gone from the cache, so it must reload to keep working.
  // (The tab that clicked Reload reloads itself. A page the worker never controlled has no old files to lose.)
  if (sw.controller)
    sw.addEventListener('controllerchange', () => {
      if (!taking.now) toastReload(hooks);
    });
  if (reg.installing) track(reg.installing);
  reg.addEventListener('updatefound', () => reg.installing && track(reg.installing));
}

/** Registers the worker in a built app. The worker file sits next to index.html, so its scope is the app's own base path. */
export function startPwa() {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  void navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL, updateViaCache: 'none' })
    .then((reg) => watchRegistration(reg, navigator.serviceWorker))
    .catch(() => {}); // no worker: the app works online as before
}

// ---- install ----
interface InstallEvent extends Event {
  prompt(): Promise<void>;
}
interface PwaState {
  canInstall: boolean;
  installed: boolean;
  prompt: InstallEvent | null;
}
export const usePwa = create<PwaState>()(() => ({ canInstall: false, installed: false, prompt: null }));

const standalone = () =>
  typeof window.matchMedia === 'function' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);

/** Captures the browser's install offer (no pop-up: only the Settings row shows it) and the installed state. Returns the cleanup. */
export function trackInstall(win: Window): () => void {
  if (standalone()) usePwa.setState({ installed: true });
  const onOffer = (e: Event) => {
    e.preventDefault();
    usePwa.setState({ canInstall: true, prompt: e as InstallEvent });
  };
  const onInstalled = () => usePwa.setState({ installed: true, canInstall: false, prompt: null });
  win.addEventListener('beforeinstallprompt', onOffer);
  win.addEventListener('appinstalled', onInstalled);
  return () => {
    win.removeEventListener('beforeinstallprompt', onOffer);
    win.removeEventListener('appinstalled', onInstalled);
  };
}

export async function installApp() {
  const p = usePwa.getState().prompt;
  if (!p) return;
  usePwa.setState({ canInstall: false, prompt: null }); // the offer works once
  await p.prompt();
}

/** Safari on iPhone or iPad cannot be asked to install: it needs the Share menu. An iPad asking for the desktop site looks like a Mac with a touch screen. */
export function isIosSafari(ua: string, touchPoints: number): boolean {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}
