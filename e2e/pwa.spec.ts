import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { writePwaFiles } from '../scripts/pwa-build';
import { addFiles, openApp, sampleFile, trySample } from './helpers';

// DEV-45: the installable offline app. The first tests run against the preview server (the same build as the other e2e files);
// the update test serves two builds of its own from a small server, so it can swap them under an open page.

const registered = async (page: Page) => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  // The first visit is not controlled (no clients.claim, by design): reload once so the worker serves the page.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
};
const cacheNames = (page: Page) => page.evaluate(() => caches.keys());

test('the manifest is valid and stays inside the app, and the worker registers with the app folder as its scope', async ({ page }) => {
  await openApp(page);
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  expect(href).toBe('./manifest.webmanifest');
  const res = await page.request.get(new URL(href!, page.url()).href);
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m).toMatchObject({ name: 'FlakeLens', start_url: './', scope: './', id: './', display: 'standalone' });
  for (const icon of m.icons) expect((await page.request.get(new URL(icon.src, page.url()).href)).ok(), icon.src).toBe(true);
  expect(m.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes} ${i.purpose ?? 'any'}`)).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  const scope = await page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.scope));
  expect(scope).toBe(new URL('./', page.url()).href); // /flakelens/ here, and on Pages
});

test('offline after the first load: the app loads, the sample works and importing a file works', async ({ page, context }) => {
  await openApp(page);
  await registered(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await trySample(page);
  await expect(page.locator('.ranked-row').first()).toBeVisible();
  await page.getByRole('button', { name: 'Exit sample' }).click();
  await addFiles(page, [sampleFile('run-00.json'), sampleFile('run-01.json')]);
  await expect(page).toHaveURL(/#\/tests$/);
  await expect(page.locator('.ranked-row').first()).toBeVisible();
  await context.setOffline(false);
});

test('the worker stores build files only: after an import there is one build cache, and nothing the person loaded is in it; Clear all data keeps it', async ({ page }) => {
  await openApp(page);
  await registered(page);
  await addFiles(page, [sampleFile('run-00.json'), sampleFile('run-01.json')]);
  await expect(page.locator('.ranked-row').first()).toBeVisible();
  const names = await cacheNames(page);
  expect(names).toHaveLength(1);
  expect(names[0]).toMatch(/^flakelens-precache-[0-9a-f]{12}$/);
  const urls = await page.evaluate(async (n) => (await (await caches.open(n)).keys()).map((r) => r.url), names[0]!);
  const dist = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dist(path.join(dir, e.name)).map((f) => `${e.name}/${f}`) : [e.name]));
  const built = new Set(dist('dist').filter((f) => f !== 'sw.js' && f !== 'manifest.webmanifest' && !f.endsWith('.map')));
  for (const u of urls) {
    const rel = u.replace(new URL('./', page.url()).href, '');
    expect(rel === '' || built.has(rel), u).toBe(true); // every entry is a build file (or the app's own address)
  }
  // a fake entry in another cache, as if something had stored user data: Clear all data removes it and keeps the build cache
  await page.evaluate(async () => {
    await (await caches.open('flakelens-user-test')).put('/flakelens/user-report', new Response('private'));
    await (await caches.open('other-app-v1')).put('/other/x', new Response('theirs')); // another project on the same origin
  });
  expect(await cacheNames(page)).toHaveLength(3);
  await page.goto('./#/data');
  await page.getByRole('button', { name: 'Clear all data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear all data' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Find your flaky tests' })).toBeVisible();
  expect((await cacheNames(page)).sort()).toEqual([...names, 'other-app-v1'].sort()); // the fake user cache is gone, the build cache and the other project's cache stay
  await page.evaluate(() => caches.delete('other-app-v1'));
  expect(await page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length))).toBe(1); // nothing unregistered
});

// ---- update flow: build A is loaded, build B is served, the toast appears, Reload gives B only ----
function makeBuild(label: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), `flakelens-${label}-`));
  cpSync('dist', dir, { recursive: true });
  const assets = path.join(dir, 'assets');
  const main = readdirSync(assets).find((f) => f.startsWith('index-') && f.endsWith('.js'))!;
  writeFileSync(path.join(assets, main), readFileSync(path.join(assets, main), 'utf8') + `\nwindow.__build=${JSON.stringify(label)};\n`);
  writePwaFiles(dir); // new file hashes, new cache name
  return dir;
}
const TYPES: Record<string, string> = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };

test('an update: the toast appears with Reload, the open page keeps running build A, Reload gives build B only and removes the old cache', async ({ page }) => {
  const a = makeBuild('A');
  const b = makeBuild('B');
  let root = a;
  const server: Server = createServer((req, res) => {
    const p = decodeURIComponent((req.url ?? '/').split('?')[0]!).replace(/^\/flakelens\//, '');
    const file = path.join(root, p === '' ? 'index.html' : p);
    try {
      if (!path.resolve(file).startsWith(path.resolve(root))) throw new Error('outside');
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(readFileSync(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as { port: number }).port;
  const url = `http://localhost:${port}/flakelens/`;
  try {
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await registered(page);
    expect(await page.evaluate(() => (window as { __build?: string }).__build)).toBe('A');
    const before = await cacheNames(page);

    root = b; // the host now serves a new build
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()));
    const toast = page.getByText('A new version of FlakeLens is ready. Reload to use it.');
    await expect(toast).toBeVisible();
    // the update toast, scanned with axe (DEV-46): serious and critical findings fail
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    expect(await page.evaluate(() => (window as { __build?: string }).__build)).toBe('A'); // the open page was not swapped
    expect(await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r!.waiting))).toBe(true);
    expect(await cacheNames(page)).toHaveLength(2); // the new build is stored, the old one still serves

    await page.getByRole('button', { name: 'Reload', exact: true }).click();
    await expect.poll(() => page.evaluate(() => (window as { __build?: string }).__build).catch(() => 'reloading')).toBe('B'); // the page reloads itself
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect.poll(() => cacheNames(page).catch(() => [])).toHaveLength(1); // the old cache went on activate
    expect((await cacheNames(page))[0]).not.toBe(before[0]);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

// A host that redirects /index.html to / (Cloudflare Pages does: a 308). The worker fetches index.html to store it; a response that
// followed a redirect is marked "redirected", and a browser refuses to show such a response for a page load. The worker stores plain
// copies, so the app still loads with the worker in control, online and offline. GitHub Pages does not redirect, so the other tests
// never saw this (found on the live Cloudflare site, DEV-46).
test('a host that redirects /index.html: the page still loads with the worker in control, online and offline', async ({ page, context }) => {
  const dir = makeBuild('R');
  const server: Server = createServer((req, res) => {
    const p = decodeURIComponent((req.url ?? '/').split('?')[0]!).replace(/^\/flakelens\//, '');
    if (p === 'index.html') return void res.writeHead(308, { location: '/flakelens/' }).end();
    const file = path.join(dir, p === '' ? 'index.html' : p);
    try {
      if (!path.resolve(file).startsWith(path.resolve(dir))) throw new Error('outside');
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(readFileSync(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, r));
  const url = `http://localhost:${(server.address() as { port: number }).port}/flakelens/`;
  try {
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await registered(page); // reloads once the worker is active: this load is served by the worker
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => (window as { __build?: string }).__build)).toBe('R');
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await context.setOffline(false);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

// DEV-46 review I-1: two tabs on build A. One takes build B; the other (still running A) is told, and when it asks for a screen file that
// build B no longer has, it shows Reload instead of a blank page. Build B here has no Settings chunk, as after a deploy that renamed it.
test('two tabs: the tab that did not click Reload is told, and a screen whose file is gone offers Reload, not a blank page', async ({ page, context }) => {
  const a = makeBuild('A');
  const b = makeBuild('B');
  for (const f of readdirSync(path.join(b, 'assets'))) if (f.startsWith('Settings-')) rmSync(path.join(b, 'assets', f));
  writePwaFiles(b); // the file list now lacks the Settings chunk
  let root = a;
  const server: Server = createServer((req, res) => {
    const p = decodeURIComponent((req.url ?? '/').split('?')[0]!).replace(/^\/flakelens\//, '');
    const file = path.join(root, p === '' ? 'index.html' : p);
    try {
      if (!path.resolve(file).startsWith(path.resolve(root))) throw new Error('outside');
      const body = readFileSync(file); // read first: a missing file must be a clean 404
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, r));
  const url = `http://localhost:${(server.address() as { port: number }).port}/flakelens/`;
  const build = (p: Page) => p.evaluate(() => (window as { __build?: string }).__build).catch(() => 'reloading');
  try {
    await page.goto(url);
    await registered(page); // tab 1, on build A, controlled
    const tab2 = await context.newPage();
    await tab2.goto(url);
    await expect.poll(() => tab2.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    root = b;
    await tab2.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()));
    await tab2.getByRole('button', { name: 'Reload', exact: true }).click();
    await expect.poll(() => build(tab2)).toBe('B');

    // tab 1 still runs build A, and is told
    expect(await build(page)).toBe('A');
    await expect(page.getByText('A new version of FlakeLens is ready. Reload to use it.')).toBeVisible();
    // it ignores that and opens Settings: build B has no such file. No blank page: the alert with Reload.
    await page.evaluate(() => (window.location.hash = '#/settings'));
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('A new version of FlakeLens is ready. Reload to use it.');
    await alert.getByRole('button', { name: 'Reload', exact: true }).click();
    await expect.poll(() => build(page)).toBe('B');
  } finally {
    await new Promise((r) => server.close(r));
  }
});
