/* global self, caches */
// Replacement for the FlakeLens service worker at the old GitHub Pages address (DEV-56, PR C). The old worker kept the old app
// in its cache, so a returning visitor would never see the redirect. A browser fetches this file when the old worker's page is
// opened, installs it in place of the old one, and it cleans up and leaves. It answers no requests (no fetch listener), stores
// nothing, loads no script, and never answers with a redirected response; the stub page does the redirect with a meta tag.
'use strict';

const PREFIX = 'flakelens-'; // every cache the app made starts with this; nothing else on this origin is touched

self.addEventListener('install', () => {
  self.skipWaiting(); // nothing to wait for: the old worker must go now
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // 1. The old app's caches.
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith(PREFIX)).map((n) => caches.delete(n)));
      // 2. Open pages of this app, controlled or not, go to the stub page in the scope (same origin: a worker cannot navigate a page
      //    to another origin; the stub page then redirects). Only pages inside the scope: this is a github.io user origin and other
      //    projects' pages are open on it too.
      const scope = self.registration.scope;
      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      //    Not awaited: the new page load waits until this worker has finished activating, so waiting for it here would hang the page.
      for (const c of pages.filter((p) => p.url.startsWith(scope))) c.navigate(scope).catch(() => undefined);
      // 3. Last: this worker is not needed any more.
      await self.registration.unregister();
    })(),
  );
});
