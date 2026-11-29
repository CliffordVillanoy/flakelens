import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { PRECACHE_PREFIX as PREFIX } from '../src/ui/lib/userCaches.ts'; // the app deletes every cache without this prefix on Clear all data

// DEV-45: the installable app, without a dependency. After the build this writes two files next to index.html:
//   sw.js                 scripts/sw.template.js with the build's file list (path and sha-256 each) and a cache name that carries the build hash
//   manifest.webmanifest  the web app manifest
// Everything is relative to the page, so it works under any base path (/flakelens/ on Pages) and stays inside it.

const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

/** Not stored by the worker: itself, the manifest, and the host files (_headers is not served as a file on some hosts, 404.html is an error page). */
const NOT_PRECACHED = new Set(['sw.js', 'manifest.webmanifest', '_headers', '404.html']);

/** The static files of the build that the worker stores: everything except those and source maps. */
export function listBuildFiles(dir: string): [string, string][] {
  const out: [string, string][] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const rel = relative(dir, p).split('\\').join('/');
        if (NOT_PRECACHED.has(rel) || rel.endsWith('.map')) continue;
        out.push([rel, sha256(readFileSync(p))]);
      }
    }
  };
  walk(dir);
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/** The cache name: the prefix plus a hash of every file path and content, so a new build is a new cache. */
export const cacheName = (files: [string, string][]) => PREFIX + sha256(JSON.stringify(files)).slice(0, 12);

/**
 * The worker source: the template with the cache name and the file list put in. The hash list is written into sw.js at build
 * time, as one constant. sw.js itself is not in the hashed set: it is never cached, and the browser fetches it for its update
 * checks over HTTPS with updateViaCache "none", so it never comes from the HTTP cache.
 */
export function renderWorker(template: string, cache: string, files: [string, string][]): string {
  return template.replace("'__CACHE__'", () => JSON.stringify(cache).replace(/"/g, "'")).replace('const FILES = __FILES__;', () => `const FILES = ${JSON.stringify(files)};`);
}

export function webManifest() {
  return {
    id: './',
    name: 'FlakeLens',
    short_name: 'FlakeLens',
    description: 'Rank flaky tests from your CI results. Everything stays in your browser.',
    start_url: './',
    scope: './',
    display: 'standalone' as const,
    background_color: '#0d1117',
    theme_color: '#0d1117',
    icons: [
      { src: 'brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'brand/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ] as { src: string; sizes: string; type: string; purpose?: string }[],
  };
}

/** The build fails, not the page, when a path could leave the base path: only plain relative paths inside the build are allowed. */
export function checkPaths(files: [string, string][]) {
  if (files.length === 0) throw new Error('pwa: nothing to precache (is the build output folder empty?)');
  for (const [p] of files) if (!/^(?!.*\.\.)(?!\/)(?!.*\/\/)[\w.-]+(?:\/[\w.-]+)*$/.test(p)) throw new Error(`pwa: ${p} is outside the base path`);
}

export function writePwaFiles(dir: string, template = readFileSync(join(import.meta.dirname, 'sw.template.js'), 'utf8')) {
  const files = listBuildFiles(dir);
  checkPaths(files);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'sw.js'), renderWorker(template, cacheName(files), files));
  writeFileSync(join(dir, 'manifest.webmanifest'), JSON.stringify(webManifest(), null, 2));
}

export function pwaPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'flakelens-pwa',
    apply: 'build',
    configResolved: (c) => void (outDir = join(c.root, c.build.outDir)),
    closeBundle: () => writePwaFiles(outDir),
  };
}
