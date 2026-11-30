import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// DEV-56 PR C: the old GitHub Pages address publishes only redirect-stub/. The replacement worker must remove the old app's caches,
// send open pages in its scope to the stub, and unregister, in that order, without touching anything else on the github.io origin.
const SCOPE = 'https://cliffordvillanoy.github.io/flakelens/';
const NEW = 'https://flakelens.pages.dev/';
const source = readFileSync('redirect-stub/sw.js', 'utf8');

function boot(cacheNames: string[], pageUrls: string[]) {
  const log: string[] = [];
  const listeners: Record<string, (e: { waitUntil: (p: Promise<unknown>) => void }) => void> = {};
  const sandbox = {
    self: {
      registration: { scope: SCOPE, unregister: async () => void log.push('unregister') },
      addEventListener: (t: string, fn: (typeof listeners)[string]) => void (listeners[t] = fn),
      skipWaiting: () => void log.push('skipWaiting'),
      clients: {
        matchAll: async (o: { type: string; includeUncontrolled: boolean }) => {
          log.push(`matchAll ${o.type} uncontrolled=${o.includeUncontrolled}`);
          return pageUrls.map((url) => ({ url, navigate: async (to: string) => void log.push(`navigate ${url} -> ${to}`) }));
        },
        claim: () => void log.push('claim'),
      },
    },
    caches: { keys: async () => cacheNames, delete: async (n: string) => void log.push(`delete ${n}`) },
    Promise,
  };
  vm.runInNewContext(source, sandbox);
  const run = async (type: string) => {
    const waits: Promise<unknown>[] = [];
    listeners[type]?.({ waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
  };
  return { log, listeners, run };
}

describe('redirect-stub/sw.js', () => {
  it('answers no request, so it can never serve a redirected response or a stored page', () => {
    const w = boot([], []);
    expect(Object.keys(w.listeners).sort()).toEqual(['activate', 'install']);
    expect(source).not.toMatch(/importScripts|fetch\(|cache\.put|caches\.open|clients\.claim|respondWith/);
  });

  it('takes over at once on install', async () => {
    const w = boot([], []);
    await w.run('install');
    expect(w.log).toEqual(['skipWaiting']);
  });

  it('activate: deletes only flakelens-* caches, then sends the open pages in scope (controlled or not) to the stub, then unregisters', async () => {
    const w = boot(['flakelens-precache-abc', 'flakelens-other', 'someone-elses-cache'], [SCOPE, SCOPE + '#/tests']);
    await w.run('activate');
    expect(w.log).toEqual([
      'delete flakelens-precache-abc',
      'delete flakelens-other',
      'matchAll window uncontrolled=true',
      `navigate ${SCOPE} -> ${SCOPE}`,
      `navigate ${SCOPE}#/tests -> ${SCOPE}`,
      'unregister',
    ]);
  });

  it('leaves other projects open on the same github.io origin alone', async () => {
    const w = boot([], [SCOPE, 'https://cliffordvillanoy.github.io/other-project/', 'https://cliffordvillanoy.github.io/flakelens-notes/']);
    await w.run('activate');
    expect(w.log.filter((l) => l.startsWith('navigate'))).toEqual([`navigate ${SCOPE} -> ${SCOPE}`]);
  });

  it('does not wait for a navigation to finish: that page load waits for this activation, so waiting would hang the page (found in a real browser)', async () => {
    const log: string[] = [];
    const listeners: Record<string, (e: { waitUntil: (p: Promise<unknown>) => void }) => void> = {};
    vm.runInNewContext(source, {
      self: {
        registration: { scope: SCOPE, unregister: async () => void log.push('unregister') },
        addEventListener: (t: string, fn: (typeof listeners)[string]) => void (listeners[t] = fn),
        skipWaiting: () => undefined,
        clients: { matchAll: async () => [{ url: SCOPE, navigate: () => new Promise(() => undefined) }] }, // never settles
      },
      caches: { keys: async () => [], delete: async () => true },
      Promise,
    });
    const waits: Promise<unknown>[] = [];
    listeners.activate!({ waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
    expect(log).toEqual(['unregister']);
  });

  it('a page that refuses navigation does not stop the unregister', async () => {
    const log: string[] = [];
    const listeners: Record<string, (e: { waitUntil: (p: Promise<unknown>) => void }) => void> = {};
    vm.runInNewContext(source, {
      self: {
        registration: { scope: SCOPE, unregister: async () => void log.push('unregister') },
        addEventListener: (t: string, fn: (typeof listeners)[string]) => void (listeners[t] = fn),
        skipWaiting: () => undefined,
        clients: { matchAll: async () => [{ url: SCOPE, navigate: async () => Promise.reject(new TypeError('no')) }] },
      },
      caches: { keys: async () => [], delete: async () => true },
      Promise,
    });
    const waits: Promise<unknown>[] = [];
    listeners.activate!({ waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
    expect(log).toEqual(['unregister']);
  });
});

describe('redirect-stub pages', () => {
  const index = readFileSync('redirect-stub/index.html', 'utf8');

  it('index.html and 404.html are the same page, so an old deep link also lands on the redirect', () => {
    expect(readFileSync('redirect-stub/404.html', 'utf8')).toBe(index);
  });

  it('redirects to the new address with a meta refresh, has no script and no other link or resource', () => {
    expect(index).toContain(`<meta http-equiv="refresh" content="0;url=${NEW}" />`);
    expect(index).toContain("content=\"default-src 'none'\"");
    expect(index).not.toMatch(/<script|<link|<img|<iframe|<style| style=/i);
    const urls = [...index.matchAll(/https?:\/\/[^"'<\s)]+/g)].map((m) => m[0]);
    expect(new Set(urls)).toEqual(new Set([NEW]));
  });
});
