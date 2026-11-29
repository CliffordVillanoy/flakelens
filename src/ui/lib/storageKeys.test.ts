import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

// DEV-45 (security): the live site shares its origin (a github.io user site) with other projects, so everything this app writes
// to the origin's storage carries the flakelens prefix: preferences in localStorage, the database in IndexedDB, caches in Cache Storage.
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
  });
const src = files('src').map((f) => ({ f: f.split(path.sep).join('/'), code: readFileSync(f, 'utf8') }));

it('localStorage is used only by the prefs module, and every key it writes starts with "flakelens."', () => {
  const users = src.filter((s) => /localStorage|sessionStorage/.test(s.code)).map((s) => s.f);
  expect(users.filter((f) => f !== 'src/ui/test-setup.ts')).toEqual(['src/ui/lib/prefs.ts']);
  const prefs = src.find((s) => s.f === 'src/ui/lib/prefs.ts')!.code;
  expect(prefs).toContain("const PREFIX = 'flakelens.';");
  expect(prefs.match(/\.(?:getItem|setItem|removeItem)\(([^)]*)\)/g)?.every((c) => /\(PREFIX \+ key[,)]|\(k\)|\(k\b/.test(c))).toBe(true);
});

it('no code touches cookies, and IndexedDB is opened only through the database module with a flakelens name', () => {
  expect(src.filter((s) => /document\.cookie/.test(s.code)).map((s) => s.f)).toEqual([]);
  expect(src.filter((s) => /indexedDB\.open|extends Dexie/.test(s.code)).map((s) => s.f)).toEqual(['src/ui/data/db.ts']);
  expect(src.find((s) => s.f === 'src/ui/data/db.ts')!.code).toMatch(/super\('flakelens'\)/);
});

it('the app opens a cache only in the worker, named with the build prefix', () => {
  expect(src.filter((s) => /caches\.open/.test(s.code)).map((s) => s.f)).toEqual([]);
  expect(readFileSync('scripts/sw.template.js', 'utf8').match(/caches\.open\(([^)]*)\)/g)).toEqual(['caches.open(CACHE)']);
});
