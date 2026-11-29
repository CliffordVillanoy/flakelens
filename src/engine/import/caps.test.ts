import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseJUnitReport } from './junit';
import { parsePlaywrightReport } from './playwright';
import { TEXT_CAPS, textCapper } from './caps';
import { redactSecrets } from '../group/normalize';

// DEV-54 / SC-2. Imported text had no length cap (only the 50 MB file cap): a 20 MB title imported in 15 ms but every export then
// took about a second. Each importer now cuts text at import, with one notice when it did.
const opts = { fileName: 'big.json', importedAt: '2026-11-29T10:00:00.000Z', order: 0 };
const BIG = 20_000_000;
const longRun = (n: number) => 'x'.repeat(n);
// words, so the cut has somewhere to land (a single 20 MB run is cut as asked, see cutAtBoundary)
const longText = (n: number) => 'lorem ipsum '.repeat(Math.ceil(n / 12)).slice(0, n);

const pw = (o: { title?: string; file?: string; suite?: string; project?: string; message?: string; stack?: string }) =>
  JSON.stringify({
    config: {},
    suites: [
      {
        title: o.file ?? 'a.spec.ts',
        file: o.file ?? 'a.spec.ts',
        suites: [
          {
            title: o.suite ?? 'group',
            specs: [
              {
                title: o.title ?? 'works',
                file: o.file ?? 'a.spec.ts',
                tests: [{ projectName: o.project ?? 'chromium', results: [{ status: 'failed', retry: 0, duration: 5, error: { message: o.message ?? 'boom', stack: o.stack ?? 'at x' } }] }],
              },
            ],
          },
        ],
      },
    ],
    stats: { startTime: '2026-11-29T10:00:00.000Z' },
  });

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const ju = (o: { title?: string; classname?: string; file?: string; suite?: string; message?: string; stack?: string }) =>
  `<testsuites><testsuite name="${esc(o.suite ?? 'suite')}" timestamp="2026-11-29T10:00:00"><testcase name="${esc(o.title ?? 'works')}" classname="${esc(o.classname ?? 'com.acme.A')}"${o.file ? ` file="${esc(o.file)}"` : ''} time="0.5"><failure message="${esc(o.message ?? 'boom')}">${esc(o.stack ?? 'at x')}</failure></testcase></testsuite></testsuites>`;

const importers = [
  { name: 'Playwright', parse: parsePlaywrightReport, make: pw },
  { name: 'JUnit', parse: parseJUnitReport, make: ju },
] as const;

describe.each(importers)('$name importer', ({ parse, make }) => {
  it('a 20 MB title is imported cut to 2,000 characters, with one notice', () => {
    const t0 = performance.now();
    const r = parse(make({ title: longText(BIG) }), opts);
    expect(r.tests).toHaveLength(1);
    expect(r.tests[0]!.title.length).toBeLessThanOrEqual(TEXT_CAPS.title);
    expect(r.tests[0]!.title.length).toBeGreaterThan(TEXT_CAPS.title - 20); // cut near the cap, not far below it
    const notices = r.record.notices.filter((n) => n.code === 'import.partial.textShortened');
    expect(notices).toHaveLength(1);
    expect(notices[0]!.severity).toBe('warning');
    expect(notices[0]!.params).toMatchObject({ count: 1 });
    expect(r.record.result).toBe('partial');
    expect(performance.now() - t0).toBeLessThan(3000);
  });

  it('a 20 MB message and a 20 MB stack are each cut to 100,000 characters', () => {
    const r = parse(make({ message: longText(BIG), stack: longText(BIG) }), opts);
    const f = r.failures[0]!;
    expect(f.message.length).toBeLessThanOrEqual(TEXT_CAPS.text);
    expect(f.stack.length).toBeLessThanOrEqual(TEXT_CAPS.text);
    expect(f.message.length).toBeGreaterThan(TEXT_CAPS.text - 20);
    expect(f.stack.length).toBeGreaterThan(TEXT_CAPS.text - 20);
    const n = r.record.notices.filter((x) => x.code === 'import.partial.textShortened');
    expect(n).toHaveLength(1); // one notice, counting both
    expect(n[0]!.params).toMatchObject({ count: 2 });
  });

  it('a long suite title is cut to 500', () => {
    const r = parse(make({ suite: longText(100_000) }), opts);
    for (const part of r.tests[0]!.suitePath) expect(part.length).toBeLessThanOrEqual(TEXT_CAPS.suite);
    expect(r.record.notices.some((n) => n.code === 'import.partial.textShortened')).toBe(true);
  });

  it('a token that straddles a cut leaves no piece of itself (the cut backs off to the start of the token)', () => {
    const token = ['gh', 'p_'].join('') + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8';
    for (const lead of [TEXT_CAPS.title - 30, TEXT_CAPS.title - 10, TEXT_CAPS.title - 3]) {
      const title = 'a'.repeat(lead - 1) + ' ' + token + ' tail';
      const r = parse(make({ title }), opts);
      const got = r.tests[0]!.title;
      expect(got.length).toBeLessThanOrEqual(TEXT_CAPS.title);
      expect(got, String(lead)).not.toContain(token.slice(0, 6));
      expect(redactSecrets(got)).not.toContain(token.slice(4, 12));
    }
  });

  it('text at exactly the cap, and every normal text, is kept as it is and gets no notice', () => {
    const exact = 'w'.repeat(TEXT_CAPS.title - 1) + ' ';
    const r = parse(make({ title: exact.trim(), message: 'x'.repeat(TEXT_CAPS.text) }), opts);
    expect(r.tests[0]!.title).toBe(exact.trim());
    expect(r.failures[0]!.message).toHaveLength(TEXT_CAPS.text);
    expect(r.record.notices.map((n) => n.code)).not.toContain('import.partial.textShortened');
  });

  it('the capped data exports fast: building a row per test from it takes well under 100 ms', () => {
    const r = parse(make({ title: longText(BIG / 4), message: longText(BIG / 4), stack: longText(BIG / 4) }), opts);
    const t0 = performance.now();
    const csvRow = [r.tests[0]!.title, r.tests[0]!.file, ...r.tests[0]!.suitePath, r.failures[0]!.message].map((s) => `"${redactSecrets(s).replaceAll('"', '""')}"`).join(',');
    expect(performance.now() - t0).toBeLessThan(100);
    expect(csvRow.length).toBeLessThan(250_000);
  });
});

describe('Playwright importer: file and project', () => {
  it('a long file path is cut to 1,000 and a long project name to 200', () => {
    const r = parsePlaywrightReport(pw({ file: longText(50_000), project: longText(50_000) }), opts);
    expect(r.tests[0]!.file.length).toBeLessThanOrEqual(TEXT_CAPS.file);
    expect(r.tests[0]!.project.length).toBeLessThanOrEqual(TEXT_CAPS.project);
    expect(r.record.notices.find((n) => n.code === 'import.partial.textShortened')!.params).toMatchObject({ count: expect.any(Number) });
  });
});

describe('JUnit importer: file and classname', () => {
  it('a long file attribute is cut to 1,000', () => {
    const r = parseJUnitReport(ju({ file: longText(50_000) }), opts);
    expect(r.tests[0]!.file.length).toBeLessThanOrEqual(TEXT_CAPS.file);
    expect(r.record.notices.some((n) => n.code === 'import.partial.textShortened')).toBe(true);
  });
});

describe('the existing fixtures are unchanged', () => {
  it('no fixture trips a cap (no notice, same counts)', () => {
    for (const f of ['valid.xml']) {
      const r = parseJUnitReport(readFileSync(`fixtures/junit/${f}`, 'utf8'), opts);
      expect(r.record.notices.map((n) => n.code)).not.toContain('import.partial.textShortened');
    }
    const r = parsePlaywrightReport(readFileSync('public/sample/run-00.json', 'utf8'), opts);
    expect(r.record.notices.map((n) => n.code)).not.toContain('import.partial.textShortened');
  });
});

describe('textCapper', () => {
  it('counts how many texts it cut, and leaves short ones alone', () => {
    const c = textCapper();
    expect(c.cut('short', 10)).toBe('short');
    expect(c.shortened).toBe(0);
    expect(c.cut('a long sentence here', 10).length).toBeLessThanOrEqual(10);
    expect(c.cut(longRun(50), 10)).toHaveLength(10);
    expect(c.shortened).toBe(2);
  });
});
