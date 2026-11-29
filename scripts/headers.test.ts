import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CSP, CSP_HEADER } from './csp';

// DEV-56: public/_headers is read by Cloudflare Pages (GitHub Pages ignores it). Text checks, no parser: the file is small and its shape is fixed.
const file = readFileSync('public/_headers', 'utf8');

/** The rules of the file: path line -> its header lines. */
function rules(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let path = '';
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!raw.startsWith(' ')) {
      path = raw.trim();
      out.set(path, []);
    } else out.get(path)!.push(raw.trim());
  }
  return out;
}
const all = rules(file);
const header = (path: string, name: string) => (all.get(path) ?? []).find((l) => l.toLowerCase().startsWith(`${name.toLowerCase()}:`))?.slice(name.length + 1).trim();

describe('public/_headers', () => {
  it('sends the same policy as the meta tag, plus frame-ancestors none', () => {
    expect(header('/*', 'Content-Security-Policy')).toBe(CSP_HEADER);
    expect(CSP_HEADER.startsWith(CSP)).toBe(true);
    expect(CSP).not.toContain('frame-ancestors'); // ignored in a meta tag
    expect(header('/*', 'Content-Security-Policy')).toContain("frame-ancestors 'none'");
  });

  it('allows no eval, no inline script and no wildcard or remote source', () => {
    const csp = header('/*', 'Content-Security-Policy')!;
    expect(csp).not.toMatch(/unsafe-eval|wasm-unsafe-eval/);
    const script = csp.split(';').find((d) => d.trim().startsWith('script-src'))!;
    expect(script.trim()).toBe("script-src 'self'");
    expect(csp).not.toMatch(/\*|https?:|data:[^;]*script/);
  });

  it('has the standard security headers on every path', () => {
    expect(header('/*', 'X-Content-Type-Options')).toBe('nosniff');
    expect(header('/*', 'Referrer-Policy')).toBe('no-referrer');
    expect(header('/*', 'Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(header('/*', 'Cross-Origin-Resource-Policy')).toBe('same-origin');
    const hsts = header('/*', 'Strict-Transport-Security')!;
    expect(hsts).toMatch(/^max-age=\d{7,}$/);
    expect(hsts).not.toMatch(/preload|includeSubDomains/);
  });

  it('denies sensors and clipboard reading but never clipboard writing (the Copy buttons need it)', () => {
    const p = header('/*', 'Permissions-Policy')!;
    for (const f of ['camera', 'microphone', 'geolocation', 'payment', 'usb', 'clipboard-read']) expect(p).toContain(`${f}=()`);
    expect(p).not.toContain('clipboard-write');
  });

  it('shows the brand images to other origins and keeps everything else same-origin', () => {
    expect(all.get('/brand/*')).toEqual(['! Cross-Origin-Resource-Policy', 'Cross-Origin-Resource-Policy: cross-origin']);
  });

  it('revalidates the unhashed entry files and caches only the hashed assets for a year', () => {
    for (const p of ['/index.html', '/sw.js', '/manifest.webmanifest']) expect(header(p, 'Cache-Control'), p).toBe('no-cache');
    expect(header('/assets/*', 'Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(header('/*', 'Cache-Control')).toBeUndefined(); // a host may merge it with its own default
    const immutable = [...all.entries()].filter(([, l]) => l.some((x) => /immutable/.test(x))).map(([p]) => p);
    expect(immutable).toEqual(['/assets/*']);
  });

  it('is plain: no wildcard-only host rules, and the meta policy in the build is the same constant', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).toContain("from './scripts/csp.ts'");
    expect(file).not.toMatch(/Access-Control-Allow-Origin/);
  });

  it('has a 404 page that is a static file, so an unknown path is not answered with the app', () => {
    const html = readFileSync('public/404.html', 'utf8');
    expect(html).toContain('Page not found');
    expect(html).not.toMatch(/<script/i);
  });
});
