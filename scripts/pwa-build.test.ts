import { expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { cacheName, checkPaths, listBuildFiles, webManifest, writePwaFiles } from './pwa-build';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

// DEV-45: the build writes sw.js and manifest.webmanifest next to the built page. Criteria 1, 11a, 11b, 11e, 11g.
function fakeDist(extra: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'flakelens-dist-'));
  const put = (p: string, body: string) => {
    mkdirSync(join(dir, p, '..'), { recursive: true });
    writeFileSync(join(dir, p), body);
  };
  const base = { 'index.html': '<html></html>', 'assets/index-AAA.js': 'js', 'assets/index-AAA.js.map': 'map', 'brand/icon-192.png': 'png', 'sample/run-00.json': '{}', ...extra };
  for (const [p, body] of Object.entries(base)) put(p, body);
  return { dir, put };
}

it('lists the built static files with a sha-256 each, in a stable order, without the worker, maps and the manifest', () => {
  const { dir } = fakeDist();
  writeFileSync(join(dir, 'sw.js'), 'old worker');
  writeFileSync(join(dir, 'manifest.webmanifest'), '{}');
  const list = listBuildFiles(dir);
  expect(list.map(([p]) => p)).toEqual(['assets/index-AAA.js', 'brand/icon-192.png', 'index.html', 'sample/run-00.json']);
  expect(list.every(([, h]) => /^[0-9a-f]{64}$/.test(h))).toBe(true);
});

it('host files are not stored by the worker: _headers (not always served as a file) and 404.html (an error page)', () => {
  const { dir } = fakeDist();
  writeFileSync(join(dir, '_headers'), '/*\n  X-Test: 1\n');
  writeFileSync(join(dir, '404.html'), '<h1>not found</h1>');
  expect(listBuildFiles(dir).map(([p]) => p)).toEqual(['assets/index-AAA.js', 'brand/icon-192.png', 'index.html', 'sample/run-00.json']);
});

it('the worker and the manifest are written next to index.html, with the build hash in the cache name and no placeholder left', () => {
  const { dir } = fakeDist();
  writePwaFiles(dir);
  const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
  const name = cacheName(listBuildFiles(dir));
  expect(sw).toContain(`'${name}'`);
  expect(sw).not.toContain("'__CACHE__'");
  expect(sw).not.toContain('= __FILES__');
  expect(sw).toContain('assets/index-AAA.js');
  expect(existsSync(join(dir, 'manifest.webmanifest'))).toBe(true);
  expect(sw).not.toContain('index-AAA.js.map'); // maps are not precached
});

it('a changed built file gives a different cache name (a new build is a new cache, so no old entry can serve new code)', () => {
  const a = fakeDist();
  const b = fakeDist({ 'assets/index-AAA.js': 'js but changed' });
  expect(cacheName(listBuildFiles(a.dir))).not.toBe(cacheName(listBuildFiles(b.dir)));
});

it('the worker lists build files only: every path is relative, inside the build and free of ".." and of another origin', () => {
  const { dir } = fakeDist();
  writePwaFiles(dir);
  const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
  const list = JSON.parse(/const FILES = (\[.*\]);/s.exec(sw)![1]!) as [string, string][];
  expect(list.length).toBeGreaterThan(0);
  for (const [p] of list) expect(p, p).toMatch(/^(?!\/)(?!.*\.\.)(?![a-z]+:)[\w./-]+$/i);
});

it('the manifest: scope, start_url and id stay inside the app (relative to the manifest itself), icons are the PNG 192, 512 and a maskable one', () => {
  const m = webManifest();
  expect(m.scope).toBe('./');
  expect(m.start_url).toBe('./');
  expect(m.id).toBe('./');
  expect(m.display).toBe('standalone');
  expect(m.name).toBe('FlakeLens');
  const sizes = m.icons.map((i) => `${i.sizes} ${i.purpose ?? 'any'}`);
  expect(sizes).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  for (const i of m.icons) {
    expect(i.src).toMatch(/^brand\/[\w-]+\.png$/);
    expect(existsSync(join('public', i.src)), i.src).toBe(true);
  }
  expect(JSON.stringify(m)).not.toMatch(/https?:/);
});

it('the worker, the build and the app agree on the cache prefix (Clear all data keeps exactly the build caches)', async () => {
  const { PRECACHE_PREFIX } = await import('../src/ui/lib/userCaches');
  expect(readFileSync('scripts/sw.template.js', 'utf8')).toContain(`const PREFIX = '${PRECACHE_PREFIX}';`);
  expect(cacheName([])).toMatch(new RegExp(`^${PRECACHE_PREFIX}`));
});

it('the build fails when there is nothing to precache (an empty or wrong output folder)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flakelens-empty-'));
  expect(() => writePwaFiles(dir)).toThrow(/nothing to precache/);
  expect(existsSync(join(dir, 'sw.js'))).toBe(false);
  writeFileSync(join(dir, 'sw.js'), 'x'); // the worker itself and the manifest do not count
  expect(() => writePwaFiles(dir)).toThrow(/nothing to precache/);
});

it('the build fails when a listed path would leave the base path: parent segments, absolute paths, other origins, odd characters', () => {
  for (const bad of ['../x.js', 'a/../../x.js', '/abs.js', 'C:/x.js', 'https://evil.test/x.js', 'a b.js', 'a//b.js', 'x?y.js']) {
    expect(() => checkPaths([[bad, sha('x')]]), bad).toThrow(/outside the base path/);
  }
  expect(() => checkPaths([['assets/index-a1B2.js', sha('x')], ['index.html', sha('y')], ['fonts/Mona-Sans.woff2', sha('z')]])).not.toThrow();
});
