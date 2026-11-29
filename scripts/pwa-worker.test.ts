import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { cacheName, renderWorker } from './pwa-build';

// The real worker source (scripts/sw.template.js), rendered the way the build renders it and run in a sandbox with a fake
// Cache Storage, network and event sources. DEV-45 criteria 1, 2 and 11: it caches the static build files only (a), cache names
// carry the build hash and old ones go on activate (b), nothing takes over a page without a message from it (d), it is
// same-origin and scoped (e), the offline page holds no user data (g), and an altered file cannot be served (h).
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const SCOPE = 'https://example.test/flakelens/';
const BUILD: Record<string, string> = { 'index.html': '<html>app</html>', 'assets/index-AAA.js': 'console.log(1)', 'assets/index-BBB.css': 'a{}', 'brand/logo.svg': '<svg/>' };
const files = Object.entries(BUILD).map(([p, body]) => [p, sha(body)] as [string, string]);

type Listener = (e: Record<string, unknown>) => void;
function boot(opts: { network?: Record<string, string>; filesList?: [string, string][]; cacheNames?: string[]; redirected?: string[]; compressed?: boolean } = {}) {
  const network = { ...BUILD, ...opts.network };
  const stores = new Map<string, Map<string, string>>((opts.cacheNames ?? []).map((n) => [n, new Map()]));
  const fetched: { url: string; cache?: string }[] = [];
  const listeners: Record<string, Listener> = {};
  const calls = { skipWaiting: 0, claim: 0, put: [] as string[], putRedirected: [] as boolean[], putHeaders: [] as [string | null, string | null][] };
  const cacheApi = {
    open: async (name: string) => {
      const m = stores.get(name) ?? new Map<string, string>();
      stores.set(name, m);
      return { put: async (url: string, res: Response) => void (calls.put.push(`${name}:${url}`), calls.putRedirected.push(res.redirected), calls.putHeaders.push([res.headers.get('content-encoding'), res.headers.get('content-length')]), m.set(url, await res.text())) };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (url: string, o?: { cacheName?: string }) => {
      const body = stores.get(o?.cacheName ?? '')?.get(url);
      return body === undefined ? undefined : new Response(body);
    },
  };
  const source = renderWorker(readFileSync('scripts/sw.template.js', 'utf8'), 'abc123', opts.filesList ?? files);
  const sandbox = {
    self: {
      location: new URL(SCOPE.replace('/flakelens/', '/flakelens/sw.js')),
      registration: { scope: SCOPE },
      addEventListener: (type: string, fn: Listener) => void (listeners[type] = fn),
      skipWaiting: () => void calls.skipWaiting++,
      clients: { claim: () => void calls.claim++ },
    },
    caches: cacheApi,
    fetch: async (req: Request | string) => {
      const url = typeof req === 'string' ? req : req.url;
      fetched.push({ url, cache: typeof req === 'string' ? undefined : req.cache });
      const rel = url.replace(SCOPE, '');
      if (!(rel in network)) return new Response('nope', { status: 404 });
      const res = new Response(network[rel], opts.compressed ? { headers: { 'content-encoding': 'br', 'content-length': '42' } } : undefined);
      if (opts.redirected?.includes(rel)) Object.defineProperty(res, 'redirected', { value: true }); // as a host that answers 308 gives it
      return res;
    },
    crypto: { subtle: { digest: async (_: string, buf: ArrayBuffer) => Uint8Array.from(Buffer.from(createHash('sha256').update(Buffer.from(buf)).digest('hex'), 'hex')).buffer } },
    Request,
    Response,
    Headers,
    URL,
    Promise,
    Uint8Array,
    Array,
    Error,
  };
  vm.runInNewContext(source, sandbox);
  const waits: Promise<unknown>[] = [];
  const dispatch = (type: string, extra: Record<string, unknown> = {}) => {
    const responded: Promise<Response>[] = [];
    listeners[type]?.({ waitUntil: (p: Promise<unknown>) => void waits.push(p), respondWith: (p: Promise<Response>) => void responded.push(p), ...extra });
    return responded;
  };
  return { stores, fetched, calls, listeners, dispatch, waits, network };
}

const req = (url: string, init: { method?: string; mode?: string } = {}) => ({ url, method: init.method ?? 'GET', mode: init.mode ?? 'cors' });

it('the cache name carries the build: the same files give the same name, a changed file gives another', () => {
  const a = cacheName([['a.js', sha('1')]]);
  expect(a).toMatch(/^flakelens-precache-[0-9a-f]{12}$/);
  expect(cacheName([['a.js', sha('1')]])).toBe(a);
  expect(cacheName([['a.js', sha('2')]])).not.toBe(a);
  expect(cacheName([['b.js', sha('1')]])).not.toBe(a);
});

it('install stores every listed build file, fetched past the HTTP cache, and nothing else', async () => {
  const w = boot();
  w.dispatch('install');
  await Promise.all(w.waits);
  expect([...w.stores.keys()]).toEqual(['abc123']);
  expect([...w.stores.get('abc123')!.keys()].sort()).toEqual([...Object.keys(BUILD).map((p) => SCOPE + p), SCOPE].sort()); // the scope itself is index.html
  expect(w.fetched.every((f) => f.url.startsWith(SCOPE))).toBe(true);
  expect(w.fetched.every((f) => f.cache === 'reload')).toBe(true);
});

it('a stale or altered file never gets into the cache: install fails, the half-made cache is removed (11h)', async () => {
  const w = boot({ network: { 'assets/index-AAA.js': 'console.log("altered by a stale CDN node")' } });
  w.dispatch('install');
  await expect(Promise.all(w.waits)).rejects.toThrow(/altered/);
  expect(w.stores.has('abc123')).toBe(false);
});

it('a file the host does not have fails the install too', async () => {
  const w = boot({ filesList: [...files, ['gone.js', sha('x')]] });
  w.dispatch('install');
  await expect(Promise.all(w.waits)).rejects.toThrow();
  expect(w.stores.has('abc123')).toBe(false);
});

it('activate deletes old build caches and nothing else, and does not claim the open pages (11b, 11d)', async () => {
  const w = boot({ cacheNames: ['flakelens-precache-old111', 'abc123', 'someone-elses-cache'] });
  w.dispatch('activate');
  await Promise.all(w.waits);
  expect([...w.stores.keys()].sort()).toEqual(['abc123', 'someone-elses-cache']);
  expect(w.calls.claim).toBe(0);
});

it('skipWaiting only on the page\'s SKIP_WAITING message: not on install, not on activate, not on other messages', async () => {
  const w = boot();
  w.dispatch('install');
  await Promise.all(w.waits);
  w.dispatch('activate');
  w.dispatch('message', { data: { type: 'something-else' } });
  w.dispatch('message', { data: 'SKIP_WAITING' });
  w.dispatch('message', { data: null });
  expect(w.calls.skipWaiting).toBe(0);
  w.dispatch('message', { data: { type: 'SKIP_WAITING' } });
  expect(w.calls.skipWaiting).toBe(1);
});

async function installed() {
  const w = boot();
  w.dispatch('install');
  await Promise.all(w.waits);
  return w;
}

it('stores plain copies, never a redirected response: a browser refuses those for a page load (Cloudflare answers /index.html with a 308)', async () => {
  const w = boot({ redirected: ['index.html'] });
  w.dispatch('install');
  await Promise.all(w.waits);
  expect(w.calls.put.length).toBeGreaterThan(0);
  expect(w.calls.putRedirected.every((r) => r === false)).toBe(true);
  expect(w.calls.put.some((p) => p.endsWith('/flakelens/'))).toBe(true); // the page at the scope root is stored too
  const [nav] = w.dispatch('fetch', { request: req(SCOPE + 'whatever', { mode: 'navigate' }) });
  const res = await nav!;
  expect(res.redirected).toBe(false);
  expect(await res.text()).toBe(BUILD['index.html']);
});

it('stored copies carry no content-encoding or content-length: the body is already decoded (a compressing host sends them)', async () => {
  const w = boot({ compressed: true });
  w.dispatch('install');
  await Promise.all(w.waits);
  expect(w.calls.putHeaders.length).toBeGreaterThan(0);
  expect(w.calls.putHeaders.every(([enc, len]) => enc === null && len === null)).toBe(true);
});

it('serves a build file from the build cache, and a navigation from the cached index.html (the offline page: no user data)', async () => {
  const w = await installed();
  w.fetched.length = 0;
  const [asset] = w.dispatch('fetch', { request: req(SCOPE + 'assets/index-AAA.js') });
  expect(await (await asset!).text()).toBe(BUILD['assets/index-AAA.js']);
  const [nav] = w.dispatch('fetch', { request: req(SCOPE + 'whatever?x=1', { mode: 'navigate' }) });
  expect(await (await nav!).text()).toBe(BUILD['index.html']);
  expect(w.fetched).toEqual([]); // nothing went to the network
});

it('never answers another origin, a non-GET request or a URL outside its scope: the browser handles those itself (11e)', async () => {
  const w = await installed();
  for (const r of [req('https://evil.test/flakelens/assets/index-AAA.js'), req(SCOPE + 'assets/index-AAA.js', { method: 'POST' }), req('https://example.test/other/x.js')])
    expect(w.dispatch('fetch', { request: r }), r.url).toEqual([]);
});

it('a request it has no file for goes to the network and is not stored (no runtime caching, 11a)', async () => {
  const w = await installed();
  w.network['api/thing.json'] = '{"private":true}';
  w.calls.put.length = 0;
  const [res] = w.dispatch('fetch', { request: req(SCOPE + 'api/thing.json') });
  expect(await (await res!).text()).toBe('{"private":true}');
  expect(w.calls.put).toEqual([]);
  expect([...w.stores.get('abc123')!.keys()].some((k) => k.includes('thing'))).toBe(false);
});

it('the worker source has no importScripts, no clients.claim, and writes to the cache only in install (11d, 11e)', () => {
  const src = readFileSync('scripts/sw.template.js', 'utf8').replace(/\/\/.*$/gm, '');
  expect(src).not.toMatch(/importScripts/);
  expect(src).not.toMatch(/clients\.claim/);
  expect(src.lastIndexOf('.put(')).toBeLessThan(src.indexOf("addEventListener('activate'")); // every cache write is in the install handler
  expect(src.match(/skipWaiting\(\)/g)?.length).toBe(1);
  expect(src).not.toMatch(/indexedDB|localStorage|sessionStorage/);
});

it('a missing file is never answered with index.html: only a page load gets it (a failed script must fail, not return HTML)', async () => {
  const w = await installed();
  // the host has no such file: the 404 comes back as it is
  const [missing] = w.dispatch('fetch', { request: req(SCOPE + 'assets/gone-XYZ.js') });
  const res = await missing!;
  expect(res.status).toBe(404);
  expect(await res.text()).not.toContain('<html>');
});

it('a worker script, a manifest or a data request is not a page load, so it does not get index.html either', async () => {
  const w = await installed();
  for (const p of ['sw.js', 'manifest.webmanifest', 'sample/none.json']) {
    const [r] = w.dispatch('fetch', { request: req(SCOPE + p, { mode: 'same-origin' }) });
    expect(await (await r!).text(), p).not.toBe(BUILD['index.html']);
  }
});
