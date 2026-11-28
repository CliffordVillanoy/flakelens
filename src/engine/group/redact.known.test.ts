import { describe, it, expect } from 'vitest';
import { REDACTED, cutAtBoundary, redactSecrets } from './normalize';

// DEV-51. Fake secrets are built at run time from pieces, so no key-shaped literal is stored in this file (GitHub push
// protection blocks such literals). The fillers are made-up letters and digits.
const j = (...parts: string[]) => parts.join('');
const FILL36 = 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8';
const tokens: Record<string, string> = {
  'GitHub personal token': j('gh', 'p_') + FILL36,
  'GitHub server token': j('gh', 's_') + FILL36,
  'GitHub oauth token': j('gh', 'o_') + FILL36,
  'GitHub fine-grained token': j('github_', 'pat_') + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4',
  'npm token': j('np', 'm_') + FILL36,
  'Slack token': j('xo', 'xb-') + '123456789012-abcdefghijkl',
  'Anthropic or OpenAI key': j('s', 'k-', 'ant-api03-') + 'AbCdEfGhIjKlMnOpQrStUvWx',
  'Google API key': j('AI', 'za') + 'SyA1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P',
  'AWS access key id': j('AK', 'IA') + 'ABCDEFGHIJKLMNOP',
  'AWS temporary key id': j('AS', 'IA') + 'ABCDEFGH12345678',
  'Stripe secret key': j('sk_', 'live_') + 'abcdefghijklmnopqrstuvwx',
  'Stripe test key': j('sk_', 'test_') + 'abcdefghijklmnopqrstuvwx',
  'Stripe restricted key': j('rk_', 'live_') + 'abcdefghijklmnopqrstuvwx',
  'Stripe publishable key': j('pk_', 'test_') + 'abcdefghijklmnopqrstuvwx',
  JWT: j('ey', 'J') + 'hbGciOiJIUzI1NiJ9.' + j('ey', 'J') + 'zdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r',
};

describe('M-1: HTTP Basic and Token credentials', () => {
  it('masks the credential after Basic, as in an Authorization header', () => {
    expect(redactSecrets('Authorization: Basic dXNlcjpwYXNz')).toBe(`Authorization: Basic ${REDACTED}`);
    expect(redactSecrets('authorization: basic dXNlcjpwYXNz')).toBe(`authorization: basic ${REDACTED}`);
    expect(redactSecrets('Proxy-Authorization: Basic YTpi')).toBe(`Proxy-Authorization: Basic ${REDACTED}`); // short, but in a header
    expect(redactSecrets('curl -H "Authorization: Basic dXNlcjpwYXNz" https://x.test')).not.toContain('dXNlcjpwYXNz');
  });

  it('masks Token credentials, and a bare "Basic <base64>" outside a header', () => {
    expect(redactSecrets('Authorization: Token abc123def456')).toBe(`Authorization: Token ${REDACTED}`);
    expect(redactSecrets('sent Basic ZXhhbXBsZTEyMw== to the proxy')).toBe(`sent Basic ${REDACTED} to the proxy`);
    expect(redactSecrets('got Token a1b2c3d4e5f6a7 back')).toBe(`got Token ${REDACTED} back`);
  });

  it('keeps line breaks: the credential ends at the end of its line, and the next line is untouched', () => {
    const out = redactSecrets('Authorization: Basic dXNlcjpwYXNz\nnext line stays\nBearer abc123\nlast');
    expect(out.split('\n')).toEqual([`Authorization: Basic ${REDACTED}`, 'next line stays', `Bearer ${REDACTED}`, 'last']);
    expect(redactSecrets('Authorization: Basic dXNlcjpwYXNz')).toBe(`Authorization: Basic ${REDACTED}`); // no following line at all
    expect(redactSecrets('Bearer abc123\n    at x.ts:1:1')).toBe(`Bearer ${REDACTED}\n    at x.ts:1:1`);
  });

  it('does not mask ordinary words that follow "Basic" or "Token"', () => {
    for (const line of ['Basic usage works', 'Token expired', 'Basic Authentication failed', 'Token refresh ok', 'the Basic plan', 'Tokens are hashed'])
      expect([line, redactSecrets(line)]).toEqual([line, line]);
  });

  it('Bearer is unchanged and nothing is masked twice', () => {
    expect(redactSecrets('Authorization: Bearer abc.def-123_456 sent')).toBe(`Authorization: Bearer ${REDACTED} sent`);
    const once = redactSecrets('Authorization: Basic dXNlcjpwYXNz\nAuthorization: Token zz99yy88xx\nAuthorization: Bearer q1w2e3');
    expect(redactSecrets(once)).toBe(once);
  });
});

describe('M-2: known token shapes', () => {
  for (const [name, token] of Object.entries(tokens)) {
    it(`masks a ${name}, in log text and in a plain name, and keeps the words around it`, () => {
      expect(redactSecrets(`key ${token} rejected`)).toBe(`key ${REDACTED} rejected`);
      expect(redactSecrets(`key ${token} rejected`, { runs: false })).toBe(`key ${REDACTED} rejected`);
      expect(redactSecrets(`feature/${token}`, { runs: false })).not.toContain(token.slice(0, 12));
      expect(redactSecrets(`fix: use ${token} and password=hunter2`, { runs: false })).toBe(`fix: use ${REDACTED} and password=${REDACTED}`);
    });
  }

  it('an AWS id is the prefix plus exactly 16 uppercase letters or digits; shorter or lowercase is not one', () => {
    const p = j('AK', 'IA');
    expect(redactSecrets(`${p}ABCDEFGHIJKLMNO rest`, { runs: false })).toBe(`${p}ABCDEFGHIJKLMNO rest`); // 15
    expect(redactSecrets(`${p.toLowerCase()}abcdefghijklmnop`, { runs: false })).toBe(`${p.toLowerCase()}abcdefghijklmnop`);
    expect(redactSecrets(`id ${p}ABCDEFGHIJKLMNOP.`, { runs: false })).toBe(`id ${REDACTED}.`);
  });

  it('a Stripe-style key needs 16 or more letters or digits after the prefix', () => {
    const s = j('sk_', 'live_');
    expect(redactSecrets(`${s}abcdefghijklmno`, { runs: false })).toBe(`${s}abcdefghijklmno`); // 15
    expect(redactSecrets(`${s}abcdefghijklmnop`, { runs: false })).toBe(REDACTED); // 16
  });

  it('masks the PRIVATE KEY marker line, with or without a key type, and leaves a PUBLIC KEY marker', () => {
    expect(redactSecrets('-----BEGIN RSA PRIVATE KEY-----')).toBe(REDACTED);
    expect(redactSecrets('-----BEGIN PRIVATE KEY-----', { runs: false })).toBe(REDACTED);
    expect(redactSecrets('-----BEGIN OPENSSH PRIVATE KEY----- found in repo')).toBe(`${REDACTED} found in repo`);
    expect(redactSecrets('-----BEGIN PUBLIC KEY-----')).toBe('-----BEGIN PUBLIC KEY-----');
  });

  it('does not touch ordinary words that merely start like a prefix', () => {
    for (const line of ['sk-learn is installed', 'the task_live_view page', 'pk_ column', 'AKIA is an acronym', 'AIza prefix', 'eyJ alone', 'xoxo', 'npm_config', 'ghp_', 'a risk-based test', 'bask-in'])
      expect([line, redactSecrets(line, { runs: false })]).toEqual([line, line]);
  });

  it('still masks what it masked before: Bearer, keyed secrets, URL credentials, long runs, line breaks kept', () => {
    expect(redactSecrets(`header x-auth: ${tokens['GitHub personal token']}`)).not.toContain('a1B2c3');
    expect(redactSecrets('token=hunter2 and Bearer abc.def')).toBe(`token=${REDACTED} and Bearer ${REDACTED}`);
    expect(redactSecrets('connect postgres://admin:pa55w0rd@db.local:5432/app failed')).toBe(`connect postgres://${REDACTED}@db.local:5432/app failed`);
    expect(redactSecrets('a\nb ' + tokens['AWS access key id'] + '\nc').split('\n')).toEqual(['a', `b ${REDACTED}`, 'c']);
  });
});

describe('M-3: a cut never leaves a piece of a token', () => {
  it('cutAtBoundary: a cut inside a run of token characters moves back to where the run starts', () => {
    const token = 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4';
    const line = 'x'.repeat(5) + ' ' + token + ' tail';
    for (let max = 7; max < 6 + token.length; max++) {
      const cut = cutAtBoundary(line, max);
      expect(cut, String(max)).toBe('xxxxx ');
    }
    expect(cutAtBoundary(line, 6 + token.length)).toBe(`xxxxx ${token}`); // the cut falls on a space: nothing to move
    expect(cutAtBoundary('short', 100)).toBe('short');
    expect(cutAtBoundary('a b', 2)).toBe('a ');
  });

  it('one run that starts at the beginning and is longer than the cut is cut as asked (its visible part is long enough for the long-run mask)', () => {
    expect(cutAtBoundary('Q'.repeat(100), 40)).toBe('Q'.repeat(40));
    expect(redactSecrets(cutAtBoundary('Q1'.repeat(50), 40))).toBe(REDACTED);
  });
});

describe('every new pattern is bounded: 50,000 hostile characters in under 100 ms (each, both modes)', () => {
  const cases: [string, string][] = [
    ['repeated AWS prefixes', j('AK', 'IA').repeat(12_500)],
    ['repeated Stripe prefixes', j('sk_', 'live_').repeat(6_250)],
    ['repeated Basic', 'Basic '.repeat(8_333)],
    ['Basic then a huge run', 'Basic ' + 'A1'.repeat(25_000)],
    ['Token then a huge run', 'Token ' + 'a1'.repeat(25_000)],
    ['repeated JWT prefix', j('ey', 'J').repeat(16_666)],
    ['JWT prefix then dots', j('ey', 'J') + 'a.'.repeat(24_000)],
    ['repeated GitHub prefix', j('gh', 'p_').repeat(12_500)],
    ['a huge sk- run', j('s', 'k-') + 'a1'.repeat(24_000)],
    ['repeated private key marker', '-----BEGIN '.repeat(4_500)],
    ['marker with a huge type', '-----BEGIN ' + 'A '.repeat(24_000)],
    ['repeated xox', j('xo', 'xb-').repeat(10_000)],
    ['repeated AIza', j('AI', 'za').repeat(12_500)],
    ['many npm prefixes', j('np', 'm_').repeat(12_500)],
    ['all of them mixed', (j('AK', 'IA') + ' ' + j('sk_', 'live_') + ' Basic ' + j('ey', 'J') + ' ' + j('gh', 'p_') + ' -----BEGIN ').repeat(1_600)],
  ];
  for (const [name, text] of cases) {
    it(name, () => {
      for (const runs of [true, false]) {
        const t0 = performance.now();
        redactSecrets(text, { runs });
        expect(performance.now() - t0, `${name} runs=${runs}`).toBeLessThan(100);
      }
    });
  }
});
