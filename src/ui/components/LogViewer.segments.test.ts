import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { MAX_MARKS_PER_LINE, segments } from './LogViewer';

// DEV-54 / SC-1. segments() used to filter every mark for every cut: 4x slower per doubling, 12 s for a 50,000-character line
// searched for "a". It is one linear sweep now, with at most MAX_MARKS_PER_LINE search hits marked on a line.
// The old version, kept here as the reference for small inputs.
type Seg = { text: string; quote: boolean; hit: boolean; current: boolean };
function oldSegments(text: string, quote: string | null, needle: string, currentNth: number | null): Seg[] {
  const marks: { from: number; to: number; kind: 'quote' | 'hit'; nth: number }[] = [];
  if (quote) {
    const at = text.indexOf(quote);
    if (at !== -1) marks.push({ from: at, to: at + quote.length, kind: 'quote', nth: 0 });
  }
  if (needle !== '') {
    const lower = text.toLowerCase();
    let nth = 0;
    for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, at + needle.length)) marks.push({ from: at, to: at + needle.length, kind: 'hit', nth: nth++ });
  }
  if (marks.length === 0) return [{ text, quote: false, hit: false, current: false }];
  const cuts = [...new Set([0, text.length, ...marks.flatMap((m) => [m.from, m.to])])].sort((a, b) => a - b);
  const out: Seg[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const from = cuts[i]!;
    const to = cuts[i + 1]!;
    const inside = marks.filter((m) => m.from <= from && to <= m.to);
    const hit = inside.find((m) => m.kind === 'hit');
    out.push({ text: text.slice(from, to), quote: inside.some((m) => m.kind === 'quote'), hit: !!hit, current: !!hit && hit.nth === currentNth });
  }
  return out;
}

describe('same result as before on small inputs', () => {
  it('a quote and search hits that overlap, touch, repeat or are missing', () => {
    const cases: [string, string | null, string, number | null][] = [
      ['Timeout waiting for the locator', 'waiting for', 'wait', null],
      ['Timeout waiting for the locator', 'waiting for', 'ing', 1],
      ['aaaa', 'aa', 'a', 2],
      ['aaaa', 'aaaa', 'aa', 0],
      ['abcabc', 'bca', 'c', 1],
      ['abc', 'zzz', 'q', null],
      ['abc', null, '', null],
      ['', 'x', 'x', null],
      ['MiXeD case', 'case', 'x', 0],
    ];
    for (const [text, quote, needle, nth] of cases) expect(segments(text, quote, needle.toLowerCase(), nth), JSON.stringify([text, quote, needle])).toEqual(oldSegments(text, quote, needle.toLowerCase(), nth));
  });

  it('any short text over a small alphabet, any quote, any needle, any current hit (property)', () => {
    const word = fc.string({ unit: fc.constantFrom('a', 'b', 'A', ' '), maxLength: 40 });
    fc.assert(
      fc.property(word, fc.option(word, { nil: null }), word, fc.option(fc.nat(8), { nil: null }), (text, quote, needle, nth) => {
        const n = needle.toLowerCase();
        expect(segments(text, quote, n, nth)).toEqual(oldSegments(text, quote, n, nth));
      }),
      { numRuns: 400 },
    );
  });
});

describe('dense search on a long line', () => {
  it('a 50,000-character line searched for "a" is built in under 100 ms', () => {
    const text = 'a'.repeat(50_000);
    const t0 = performance.now();
    const out = segments(text, null, 'a', 0);
    expect(performance.now() - t0).toBeLessThan(100);
    expect(out.map((s) => s.text).join('')).toBe(text); // nothing lost, whatever is marked
  });

  it('with a quote too, and with a text that alternates hit and gap', () => {
    const text = 'ab'.repeat(25_000);
    const t0 = performance.now();
    const out = segments(text, 'abab', 'a', 3);
    expect(performance.now() - t0).toBeLessThan(100);
    expect(out.map((s) => s.text).join('')).toBe(text);
  });

  it('at most MAX_MARKS_PER_LINE hits are marked on a line, and the quote is always marked', () => {
    expect(MAX_MARKS_PER_LINE).toBe(500);
    const text = 'xx ' + 'a '.repeat(5_000);
    const out = segments(text, 'xx', 'a', null);
    expect(out.filter((s) => s.hit)).toHaveLength(MAX_MARKS_PER_LINE);
    expect(out.filter((s) => s.quote && s.text === 'xx')).toHaveLength(1);
  });

  it('the current hit is marked even when it is past the cap, so "next match" is never invisible', () => {
    const text = 'a '.repeat(5_000);
    const out = segments(text, null, 'a', 4_000);
    expect(out.filter((s) => s.current)).toHaveLength(1);
    expect(out.filter((s) => s.hit).length).toBe(MAX_MARKS_PER_LINE + 1);
  });

  it('the pieces always add up to the text, for every cap case', () => {
    for (const n of [0, 1, 499, 500, 501, 1_200]) {
      const text = 'a-'.repeat(n);
      expect(segments(text, 'a-a', 'a', n > 10 ? 7 : null).map((s) => s.text).join('')).toBe(text);
    }
  });
});
