/* global self, caches, fetch, crypto, Request, Response, Headers, URL, __FILES__ */
// FlakeLens service worker (DEV-45). The build (scripts/pwa-build.ts) fills in CACHE and FILES; nothing else is configurable.
//
// What it does: stores the app's own static build files once, checks each against the sha-256 the build wrote down, and serves
// them when the page asks. What it never does: cache anything at runtime, answer another origin, touch IndexedDB, take over an
// open page by itself (no clients.claim, and skipWaiting only when the page sends the message after the person clicked Reload),
// or load scripts from anywhere (no importScripts). Every file sits under the scope, which is the folder this file is in.
'use strict';

const PREFIX = 'flakelens-precache-';
const CACHE = '__CACHE__'; // PREFIX plus a hash of the build: a new build is a new cache
const FILES = __FILES__; // [[path relative to the scope, sha-256], ...]

const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
const abs = (rel) => new URL(rel, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE);
        await Promise.all(
          FILES.map(async ([rel, sha]) => {
            // Past the HTTP cache, and checked: a stale or altered file from a host mid-deploy fails the install, so the old
            // version stays in use and old and new files are never mixed.
            const res = await fetch(new Request(abs(rel), { cache: 'reload' }));
            if (!res.ok) throw new Error('missing ' + rel);
            const body = await res.arrayBuffer();
            if (hex(await crypto.subtle.digest('SHA-256', body)) !== sha) throw new Error('altered ' + rel);
            // A plain copy, never the response itself: a host that redirects (Cloudflare answers /index.html with a 308 to /) gives a
            // response marked "redirected", and a browser refuses to show such a response for a page load (ERR_FAILED).
            // The body is already decoded, so a stored content-encoding or content-length (a compressing host sends them) would be wrong.
            const copy = () => {
              const headers = new Headers(res.headers);
              headers.delete('content-encoding');
              headers.delete('content-length');
              return new Response(body, { status: res.status, statusText: res.statusText, headers });
            };
            await cache.put(abs(rel), copy());
            if (rel === 'index.html') await cache.put(abs(''), copy()); // the scope itself is the page
          }),
        );
      } catch (err) {
        await caches.delete(CACHE);
        throw err;
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  // Old build caches go. Only this app's own (by prefix): the worker never touches a cache it did not make.
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)))));
});

self.addEventListener('message', (event) => {
  // The page sends this after the person clicked Reload on the update toast. Nothing else makes a waiting worker take over.
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Not ours: other origins, anything but GET, anything outside the scope. The browser handles those itself.
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(
    (async () => {
      // A page load gets the stored index.html (also the offline page: static, holds no user data). Anything else is a build file
      // or a request for something we do not have, which goes to the network and is not stored.
      const hit = await caches.match(req.mode === 'navigate' ? abs('') : req.url, { cacheName: CACHE });
      return hit || fetch(req);
    })(),
  );
});
