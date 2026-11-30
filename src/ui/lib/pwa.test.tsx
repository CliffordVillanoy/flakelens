import { it, expect, vi, afterEach, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Toasts, clearToasts } from '../components/Toasts';
import { useStore } from '../data/store';
import { clearPrefs, setPref } from './prefs';
import { PRECACHE_PREFIX, clearUserCaches, installApp, isIosSafari, trackInstall, usePwa, watchRegistration } from './pwa';

const forgetOffline = () => window.localStorage.removeItem('flakelens.offlineReadyShown'); // a new install
beforeEach(() => setPref('offlineReadyShown', true));
afterEach(() => {
  clearToasts();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  usePwa.setState({ canInstall: false, installed: false, prompt: null });
  useStore.setState({ mode: 'empty', storage: 'ok' });
});

// ---- fakes: a worker, a registration and the service worker container, all plain event targets ----
const worker = (state: string) => Object.assign(new EventTarget(), { state, postMessage: vi.fn() });
const registration = (o: { installing?: ReturnType<typeof worker> | null; waiting?: ReturnType<typeof worker> | null } = {}) =>
  Object.assign(new EventTarget(), { installing: null, waiting: null, ...o });
const container = (controller: object | null) => Object.assign(new EventTarget(), { controller });
const setState = (w: ReturnType<typeof worker>, state: string) => {
  (w as { state: string }).state = state;
  act(() => void w.dispatchEvent(new Event('statechange')));
};
const noReload = { reload: () => {} };

// ---- Cache Storage cleanup (security 11c) ----
function fakeCaches(names: string[]) {
  const live = new Set(names);
  return { live, keys: async () => [...live], delete: vi.fn(async (n: string) => live.delete(n)) } as unknown as CacheStorage & { live: Set<string> };
}

it('Clear all data removes this app\'s caches that are not the build precache, and keeps the precache', async () => {
  const cs = fakeCaches([`${PRECACHE_PREFIX}abc123`, 'flakelens-user-test', 'flakelens-runtime']);
  await clearUserCaches(cs);
  expect([...cs.live]).toEqual([`${PRECACHE_PREFIX}abc123`]);
});

it('a cache with another prefix survives: other projects on the same origin keep theirs', async () => {
  const cs = fakeCaches([`${PRECACHE_PREFIX}abc123`, 'flakelens-user-test', 'user-data-cache', 'workbox-precache-v2-old', 'other-app-v1']);
  await clearUserCaches(cs);
  expect([...cs.live].sort()).toEqual([`${PRECACHE_PREFIX}abc123`, 'other-app-v1', 'user-data-cache', 'workbox-precache-v2-old']);
});

it('Clear all data with no Cache Storage (an old browser, a blocked context) does nothing and does not throw', async () => {
  await expect(clearUserCaches(undefined)).resolves.toBeUndefined();
  const broken = {
    keys: async () => {
      throw new Error('blocked');
    },
  } as unknown as CacheStorage;
  await expect(clearUserCaches(broken)).resolves.toBeUndefined();
});

it('the store clears the caches too: a fake user entry in a non-precache cache is gone after clearAll, the precache stays', async () => {
  const cs = fakeCaches([`${PRECACHE_PREFIX}abc123`, 'flakelens-user-test', 'other-app-v1']);
  vi.stubGlobal('caches', cs);
  useStore.setState({ storage: 'off' });
  await useStore.getState().clearAll();
  expect([...cs.live].sort()).toEqual([`${PRECACHE_PREFIX}abc123`, 'other-app-v1']);
});

it('Clear all data unregisters nothing', async () => {
  const unregister = vi.fn();
  vi.stubGlobal('navigator', { ...navigator, serviceWorker: { getRegistrations: async () => [{ unregister }], addEventListener() {} } });
  await clearUserCaches(fakeCaches([`${PRECACHE_PREFIX}x`, 'flakelens-y']));
  expect(unregister).not.toHaveBeenCalled();
});

// ---- the update flow (criterion 2 and 11d) ----
it('a new worker that waits shows the update toast, and does not skip waiting by itself', () => {
  render(<Toasts />);
  const waiting = worker('installed');
  act(() => watchRegistration(registration({ waiting }) as never, container({}) as never, noReload));
  expect(screen.getByText('A new version of FlakeLens is ready. Reload to use it.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reload anyway' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Reload' }).className).toContain('bg-primary'); // the normal toast keeps Reload as the primary button
  expect(waiting.postMessage).not.toHaveBeenCalled(); // no skipWaiting mid-session
});

it('the toast has no timer: it is still there ten minutes later', () => {
  vi.useFakeTimers();
  render(<Toasts />);
  act(() => watchRegistration(registration({ waiting: worker('installed') }) as never, container({}) as never, noReload));
  act(() => void vi.advanceTimersByTime(10 * 60_000));
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  vi.useRealTimers();
});

it('Reload asks the waiting worker to take over, and reloads the page only when it has', () => {
  render(<Toasts />);
  const waiting = worker('installed');
  const sw = container({});
  const doReload = vi.fn();
  act(() => watchRegistration(registration({ waiting }) as never, sw as never, { reload: doReload }));
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  expect(doReload).not.toHaveBeenCalled(); // not before the new worker controls the page: never old and new files mixed
  act(() => void sw.dispatchEvent(new Event('controllerchange')));
  expect(doReload).toHaveBeenCalledTimes(1);
  act(() => void sw.dispatchEvent(new Event('controllerchange')));
  expect(doReload).toHaveBeenCalledTimes(1);
});

it('a worker found later (updatefound, then installed, with the old one in control) shows the toast', () => {
  render(<Toasts />);
  const reg = registration();
  act(() => watchRegistration(reg as never, container({}) as never, noReload));
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  const installing = worker('installing');
  (reg as { installing: unknown }).installing = installing;
  act(() => void reg.dispatchEvent(new Event('updatefound')));
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull(); // still installing
  setState(installing, 'installed');
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
});

it('with storage off and data loaded the toast says the data will go, and adds Reload anyway (read when the worker reports)', () => {
  render(<Toasts />);
  useStore.setState({ mode: 'user', storage: 'off' });
  act(() => watchRegistration(registration({ waiting: worker('installed') }) as never, container({}) as never, noReload));
  expect(screen.getByText("A new version is ready. Reloading clears your results because this browser isn't saving them.")).toBeInTheDocument();
  // only the careful choice: no plain Reload, and Reload anyway in the secondary style (this action can lose data)
  expect(screen.queryByRole('button', { name: /^Reload$/ })).toBeNull();
  const anyway = screen.getByRole('button', { name: 'Reload anyway' });
  expect(anyway.className).not.toContain('bg-primary');
  expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
});

it('Reload anyway takes the same two steps as Reload: ask the worker, reload the page only when it took over', () => {
  render(<Toasts />);
  useStore.setState({ mode: 'user', storage: 'off' });
  const waiting = worker('installed');
  const sw = container({});
  const doReload = vi.fn();
  act(() => watchRegistration(registration({ waiting }) as never, sw as never, { reload: doReload }));
  fireEvent.click(screen.getByRole('button', { name: 'Reload anyway' }));
  expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  expect(doReload).not.toHaveBeenCalled();
  act(() => void sw.dispatchEvent(new Event('controllerchange')));
  expect(doReload).toHaveBeenCalledTimes(1);
});

it('storage off but nothing loaded, sample data only, or stored data: the plain toast', () => {
  for (const [mode, storage] of [['empty', 'off'], ['sample', 'off'], ['user', 'ok']] as const) {
    clearToasts();
    useStore.setState({ mode, storage });
    const { unmount } = render(<Toasts />);
    act(() => watchRegistration(registration({ waiting: worker('installed') }) as never, container({}) as never, noReload));
    expect(screen.getByText('A new version of FlakeLens is ready. Reload to use it.'), `${mode} ${storage}`).toBeInTheDocument();
    unmount();
  }
});

it('the first visit shows no "works offline" toast: the page is not controlled by the worker yet', () => {
  forgetOffline();
  render(<Toasts />);
  const first = worker('installing');
  act(() => watchRegistration(registration({ installing: first }) as never, container(null) as never, noReload));
  setState(first, 'activated');
  expect(screen.queryByText('FlakeLens now works offline.')).toBeNull();
});

it('the next load, controlled by the worker, shows it once with an 8 s timer, and never again', () => {
  forgetOffline();
  vi.useFakeTimers();
  render(<Toasts />);
  act(() => watchRegistration(registration() as never, container({}) as never, noReload));
  expect(screen.getByText('FlakeLens now works offline.')).toBeInTheDocument();
  act(() => void vi.advanceTimersByTime(6_000));
  expect(screen.queryByText('FlakeLens now works offline.')).not.toBeNull();
  act(() => void vi.advanceTimersByTime(2_400));
  expect(screen.queryByText('FlakeLens now works offline.')).toBeNull();
  act(() => watchRegistration(registration() as never, container({}) as never, noReload)); // a third load
  expect(screen.queryByText('FlakeLens now works offline.')).toBeNull();
  vi.useRealTimers();
});

it('Clear all data keeps the once-per-install flag, so the toast does not come back after it', () => {
  forgetOffline();
  render(<Toasts />);
  act(() => watchRegistration(registration() as never, container({}) as never, noReload));
  expect(screen.getByText('FlakeLens now works offline.')).toBeInTheDocument();
  clearPrefs();
  act(() => clearToasts());
  act(() => watchRegistration(registration() as never, container({}) as never, noReload));
  expect(screen.queryByText('FlakeLens now works offline.')).toBeNull();
});

it('an updated worker (one already in control) does not say "works offline"', () => {
  render(<Toasts />);
  const w = worker('installing');
  act(() => watchRegistration(registration({ installing: w }) as never, container({}) as never, noReload));
  setState(w, 'activated');
  expect(screen.queryByText('FlakeLens now works offline.')).toBeNull();
});

// ---- install (criterion 4) ----
it('the browser install offer is captured without a pop-up, and installApp shows it once', async () => {
  const off = trackInstall(window);
  const prompt = vi.fn(async () => {});
  const ev = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  window.dispatchEvent(ev);
  expect(ev.defaultPrevented).toBe(true); // no mini-infobar: only the Settings row offers it
  expect(usePwa.getState().canInstall).toBe(true);
  expect(prompt).not.toHaveBeenCalled();
  await installApp();
  expect(prompt).toHaveBeenCalledTimes(1);
  expect(usePwa.getState().canInstall).toBe(false);
  off();
});

it('appinstalled marks the app installed', () => {
  const off = trackInstall(window);
  window.dispatchEvent(new Event('appinstalled'));
  expect(usePwa.getState().installed).toBe(true);
  off();
});

it('the standalone display mode counts as installed', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('standalone'), media: q, addEventListener() {}, removeEventListener() {} }));
  const off = trackInstall(window);
  expect(usePwa.getState().installed).toBe(true);
  off();
});

it('Safari on iPhone and iPad is told how to install; other browsers are not', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
  expect(isIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', 5)).toBe(true);
  expect(isIosSafari(mac, 5)).toBe(true); // an iPad asking for the desktop site
  expect(isIosSafari(mac, 0)).toBe(false); // a Mac
  expect(isIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1', 5)).toBe(false);
  expect(isIosSafari('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', 0)).toBe(false);
});

// ---- DEV-46 review I-1: the other tabs ----
// When one tab takes the new worker, the old build files are gone from the cache for every tab. A tab that did not click Reload must
// be told, or its lazy screens and its parser worker fail against files a new deploy removed.
it('a tab that did not click Reload is told when another tab let the new worker take over', () => {
  render(<Toasts />);
  const sw = container({});
  const doReload = vi.fn();
  act(() => watchRegistration(registration() as never, sw as never, { reload: doReload }));
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  act(() => void sw.dispatchEvent(new Event('controllerchange'))); // the other tab's Reload
  expect(screen.getByText('A new version of FlakeLens is ready. Reload to use it.')).toBeInTheDocument();
  const waiting = worker('installed');
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(doReload).toHaveBeenCalledTimes(1);
  expect(waiting.postMessage).not.toHaveBeenCalled(); // the worker is already in control: only the page reloads
});

it('the tab that clicked Reload reloads once and shows no second toast', async () => {
  render(<Toasts />);
  const sw = container({});
  const doReload = vi.fn();
  act(() => watchRegistration(registration({ waiting: worker('installed') }) as never, sw as never, { reload: doReload }));
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  act(() => void sw.dispatchEvent(new Event('controllerchange')));
  expect(doReload).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull()); // the clicked toast fades out, no second one comes
});

it('a page the worker never controlled (the first visit) is not told: it has no old files to lose', () => {
  render(<Toasts />);
  const sw = container(null);
  act(() => watchRegistration(registration() as never, sw as never, noReload));
  act(() => void sw.dispatchEvent(new Event('controllerchange')));
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
});

// DEV-46 (security check): the sticky update toast needs an old worker in control. On a first, uncontrolled visit it never shows,
// whichever way the new worker arrives; and a tab that clicked Reload does not get a second one (see the test above).
it('the update toast never shows on a first uncontrolled visit: a worker installing, installed or waiting, with no controller', () => {
  render(<Toasts />);
  const sw = container(null);
  const waiting = worker('installed');
  const installing = worker('installing');
  const reg = registration({ installing, waiting });
  act(() => watchRegistration(reg as never, sw as never, noReload));
  setState(installing, 'installed');
  act(() => void reg.dispatchEvent(new Event('updatefound')));
  act(() => void sw.dispatchEvent(new Event('controllerchange')));
  expect(screen.queryByText('A new version of FlakeLens is ready. Reload to use it.')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  expect(waiting.postMessage).not.toHaveBeenCalled();
});
