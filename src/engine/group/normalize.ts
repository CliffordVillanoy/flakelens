// Failure messages are untrusted text and can be huge. This turns one into a stable template: numbers, ids, times, paths
// and secrets are replaced by four typed tags, so the same failure looks the same on every run.
//
// Rules for this file (security review, ReDoS):
//  - the input is cut to MAX_INPUT_CHARS first, so no step can see more than that;
//  - every regex has bounded repeats or a plain class, and no group repeats something that can also match the next part;
//  - the secret and hex scan is a plain loop, not a regex.
// The angle marks are written as code points (U+2039, U+203A), never as raw characters in the source.

const L = String.fromCharCode(0x2039);
const R = String.fromCharCode(0x203a);

/** The four tags the UI draws as small grey chips. One constant, so the UI and the engine cannot drift. */
export const PLACEHOLDER = {
  n: `${L}n${R}`, // numbers and ports
  id: `${L}id${R}`, // hex, UUIDs, tokens, memory addresses, emails
  path: `${L}path${R}`, // file paths, URLs, query strings
  time: `${L}time${R}`, // timestamps
} as const;

export const MAX_INPUT_CHARS = 50_000;
export const MAX_NORMALISED_CHARS = 2_000;

const ESC = String.fromCharCode(27);
const ANSI = new RegExp(`${ESC}\\[[0-9;?]{0,20}[A-Za-z]`, 'g');
const BEARER = /\bBearer\s{1,10}[A-Za-z0-9._~+/=-]{1,2000}/gi;
const URL_LIKE = /\b[a-z][a-z0-9+.-]{1,15}:\/\/[^\s'"<>)\]]{1,2000}/gi;
const EMAIL = /[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){1,8}/g;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const DATE_TIME = /\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:[.,]\d{1,9})?)?(?:\s?(?:Z|[+-]\d{2}:?\d{2}))?/g;
const DATE = /\b\d{4}-\d{2}-\d{2}\b/g;
const CLOCK = /\b\d{1,2}:\d{2}:\d{2}(?:[.,]\d{1,9})?\b/g;
const WIN_PATH = /\b[A-Za-z]:\\(?:[^\s\\/:*?"<>|'()[\]]{1,255}\\){0,64}[^\s\\/:*?"<>|'()[\]]{1,255}(?::\d{1,6}){0,2}/g;
const POSIX_PATH = /(^|[\s(['"=,])\/(?:[\w.@%+~-]{1,255}\/){1,64}[\w.@%+~-]{1,255}(?::\d{1,6}){0,2}/g;
const QUERY = /\?[\w%.~+-]{1,100}=[^\s&"'<>)]{0,200}(?:&[\w%.~+-]{1,100}=[^\s&"'<>)]{0,200}){0,50}/g;
const MEMORY = /\b0x[0-9a-fA-F]{1,16}\b/g;
const NUMBER = /\d+(?:\.\d+)*/g;
const SPACE = /\s+/g;

const LONG_TOKEN = 24; // a run this long with letters and digits is a key or token
const HEX_RUN = 8; // a run this long made only of hex digits is a hash or an id

const isAlnum = (c: number) => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
const isDigit = (c: number) => c >= 48 && c <= 57;
const isHex = (c: number) => isDigit(c) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102);
// the characters of base64, base64url and "KEY-LIKE-THIS" tokens
const isTokenChar = (c: number) => isAlnum(c) || c === 43 || c === 47 || c === 95 || c === 61 || c === 45; // + / _ = -

// Characters that can be part of a token: base64, base64url, "KEY-LIKE-THIS", dotted JWT parts.
const isRunChar = (c: number) => isTokenChar(c) || c === 46 || c === 126; // . ~

/**
 * Cuts text to at most `max` characters without leaving a piece of a token (DEV-51). A cut that lands inside a run of token
 * characters would leave a prefix that is too short for the secret masks to recognise, so it moves back to where the run
 * starts. A run that starts at the very beginning (one run longer than `max`) is cut as asked: its visible part is long
 * enough for the long-run mask. Linear: the walk back happens once.
 */
export function cutAtBoundary(text: string, max: number): string {
  if (text.length <= max) return text;
  let end = max;
  if (end > 0 && isRunChar(text.charCodeAt(end - 1)) && isRunChar(text.charCodeAt(end))) {
    while (end > 0 && isRunChar(text.charCodeAt(end - 1))) end--;
    if (end === 0) end = max;
  }
  return text.slice(0, end);
}

/**
 * Is the run clearly a file path, not a token? Slash-separated, every segment lowercase words with at most two digits
 * (node_modules, v4, schemas). Base64 is mixed case and digit-heavy, so it never passes. When in doubt: not a path.
 */
function looksLikePath(text: string, from: number, to: number): boolean {
  let segments = 0;
  let segLen = 0;
  let segDigits = 0;
  for (let k = from; k <= to; k++) {
    const c = k === to ? 47 : text.charCodeAt(k);
    if (c === 47) {
      if (segLen > 0) segments++;
      segLen = 0;
      segDigits = 0;
      continue;
    }
    segLen++;
    if (isDigit(c)) segDigits++;
    const lower = (c >= 97 && c <= 122) || isDigit(c) || c === 95 || c === 45;
    if (!lower || segLen > 40 || segDigits > 2) return false;
  }
  return text.indexOf('/', from) !== -1 && text.indexOf('/', from) < to && segments >= 3;
}

/** Masks long key-like runs (and, when asked, hex runs) with `tag`. One pass over the text, no regex. */
function maskRuns(text: string, tag: string = PLACEHOLDER.id, hexRuns = true, keepPaths = false): string {
  const out: string[] = [];
  let copied = 0; // text before this index is already in `out`
  let i = 0;
  const n = text.length;
  while (i < n) {
    if (!isTokenChar(text.charCodeAt(i))) {
      i++;
      continue;
    }
    let j = i + 1;
    let digits = false;
    let letters = false;
    if (isDigit(text.charCodeAt(i))) digits = true;
    else if (isAlnum(text.charCodeAt(i))) letters = true;
    while (j < n && isTokenChar(text.charCodeAt(j))) {
      const c = text.charCodeAt(j);
      if (isDigit(c)) digits = true;
      else if (isAlnum(c)) letters = true;
      j++;
    }
    if (j - i >= LONG_TOKEN && digits && letters && !(keepPaths && looksLikePath(text, i, j))) {
      out.push(text.slice(copied, i), tag);
      copied = j;
    } else if (hexRuns) {
      // hex runs inside the run, split at - _ + / =
      let k = i;
      while (k < j) {
        if (!isAlnum(text.charCodeAt(k))) {
          k++;
          continue;
        }
        let m = k;
        let allHex = true;
        let hexLetter = false;
        while (m < j && isAlnum(text.charCodeAt(m))) {
          const c = text.charCodeAt(m);
          if (!isHex(c)) allHex = false;
          else if (!isDigit(c)) hexLetter = true;
          m++;
        }
        // a run of only digits is a number, not a hash
        if (allHex && hexLetter && m - k >= HEX_RUN) {
          out.push(text.slice(copied, k), tag);
          copied = m;
        }
        k = m;
      }
    }
    i = j;
  }
  if (copied === 0) return text;
  out.push(text.slice(copied));
  return out.join('');
}

export function normalizeMessage(input: string): string {
  let t = input.length > MAX_INPUT_CHARS ? cutAtBoundary(input, MAX_INPUT_CHARS) : input;
  if (t.includes(ESC)) t = t.replace(ANSI, '');
  t = t.replace(BEARER, `Bearer ${PLACEHOLDER.id}`);
  if (t.includes('://')) t = t.replace(URL_LIKE, PLACEHOLDER.path);
  if (t.includes('@')) t = t.replace(EMAIL, PLACEHOLDER.id);
  t = t.replace(UUID, PLACEHOLDER.id);
  t = t.replace(DATE_TIME, PLACEHOLDER.time).replace(DATE, PLACEHOLDER.time).replace(CLOCK, PLACEHOLDER.time);
  if (t.includes(':\\')) t = t.replace(WIN_PATH, PLACEHOLDER.path);
  if (t.includes('/')) t = t.replace(POSIX_PATH, (_m, before: string) => before + PLACEHOLDER.path);
  if (t.includes('?')) t = t.replace(QUERY, PLACEHOLDER.path);
  t = t.replace(MEMORY, PLACEHOLDER.id);
  t = maskRuns(t);
  t = t.replace(NUMBER, PLACEHOLDER.n);
  t = t.replace(SPACE, ' ').trim();
  return t.length > MAX_NORMALISED_CHARS ? t.slice(0, MAX_NORMALISED_CHARS) : t;
}

// ---- Secrets (DEV-37 follow-up) -------------------------------------------------------------------------------------
// Evidence lines and log text are quoted raw, so anything that shows or exports them passes through redactSecrets first.
// It keeps the rest of the line readable. Same rules as above: input cut to MAX_INPUT_CHARS, bounded regexes, a plain loop
// for key-like runs. verifyEvidence works on the raw text, never on this output.

export const REDACTED = '[redacted]';

// HTTP credentials: "Bearer x", "Basic x" and "Token x". Never across a line break: evidence lines are numbered on the raw
// text, so redaction must keep the lines. Bearer is always masked. Basic and Token are ordinary English words too, so they are
// masked after an Authorization header (any credential), or when the next word looks like a credential (8+ characters with a
// digit, two capitals or one of + / =): "Basic usage" and "Token expired" stay readable.
const AUTH_SCHEME = /\b(Basic|Bearer|Token)([ \t]{1,10})([A-Za-z0-9._~+/=-]{1,2000})/gi;
const AUTH_HEADER_BEFORE = /authorization["']?[ \t]{0,3}[:=][ \t]{0,3}["']?$/i; // tested on the 40 characters before a match
function looksLikeCredential(word: string): boolean {
  if (word.length < 8) return false;
  let capitals = 0;
  for (let i = 0; i < word.length; i++) {
    const c = word.charCodeAt(i);
    if (isDigit(c) || c === 43 || c === 47 || c === 61) return true;
    if (c >= 65 && c <= 90 && ++capitals === 2) return true;
  }
  return false;
}

// DEV-51: credentials with a known shape are masked even when they are short or sit inside a plain name (a commit subject, a
// branch). One list, used by the app, scripts/scrub-report.ts and scripts/verify-report.ts (both go through redactSecrets).
// Every repeat is bounded, and each starts at a word start so "risk-based" or "bask-in" is not an sk- key.
const NOT_WORD = '(?<![A-Za-z0-9_-])';
export const KNOWN_TOKENS: readonly RegExp[] = [
  new RegExp(`${NOT_WORD}gh[pousr]_[A-Za-z0-9]{20,255}`, 'g'), // GitHub personal, oauth, user, server and refresh tokens
  new RegExp(`${NOT_WORD}github_pat_[A-Za-z0-9_]{20,255}`, 'g'), // GitHub fine-grained token
  new RegExp(`${NOT_WORD}sk-[A-Za-z0-9_-]{16,255}`, 'g'), // OpenAI and Anthropic keys
  new RegExp(`${NOT_WORD}xox[abprs]-[A-Za-z0-9-]{10,255}`, 'g'), // Slack
  new RegExp(`${NOT_WORD}npm_[A-Za-z0-9]{20,255}`, 'g'), // npm
  new RegExp('(?<![A-Za-z0-9])(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Z0-9])', 'g'), // AWS access key id (20 characters)
  new RegExp(`${NOT_WORD}[spr]k_(?:live|test)_[A-Za-z0-9]{16,255}`, 'g'), // Stripe secret, publishable and restricted keys
  new RegExp(`${NOT_WORD}AIza[A-Za-z0-9_-]{30,60}`, 'g'), // Google API key
  new RegExp(`${NOT_WORD}eyJ[A-Za-z0-9_-]{10,2000}(?:\\.[A-Za-z0-9_-]{1,2000}){0,2}`, 'g'), // JWT
  /-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----/g, // the marker line of a PEM private key
];

const SECRET_URL = /\b([a-z][a-z0-9+.-]{1,15}:\/\/)[^\s/@:'"]{1,100}:[^\s/@'"]{1,200}@/gi;
const SECRET_KEY =
  /\b((?:access[_-]?key|api[_-]?key|apikey|auth(?:orization)?|client[_-]?secret|passwd|password|private[_-]?key|pwd|secret|token)\b["']?[ \t]{0,3}[:=][ \t]{0,3})(?!(?:Bearer|Basic|Token)\b|\[redacted\])(?:"[^"\n]{1,500}"|'[^'\n]{1,500}'|[^\s,;&"']{1,500})/gi;

/**
 * Masks secrets and keeps the rest of the line readable. `runs: false` skips the last step (long key-like runs of letters
 * and digits), for values such as branch names and commit subjects that are plain names, not log text (DEV-50).
 *
 * Honest limits (DEV-51): this is pattern matching, not a guarantee. It does NOT catch a secret written as natural language
 * ("the password is hunter2"), a short value after a Cookie or Set-Cookie header, a secret made only of letters, or a secret
 * with no known prefix that is shorter than the long-run mask (24 characters). A secret cut by an outside limit (the scrub's
 * 50,000-character field cap) can leave up to 23 token characters at the end of an over-long field.
 */
export function redactSecrets(input: string, opts: { runs?: boolean } = {}): string {
  let t = input.length > MAX_INPUT_CHARS ? cutAtBoundary(input, MAX_INPUT_CHARS) : input;
  for (const re of KNOWN_TOKENS) t = t.replace(re, REDACTED);
  t = t.replace(AUTH_SCHEME, (m: string, scheme: string, _gap: string, word: string, at: number) =>
    /^bearer$/i.test(scheme) ? `Bearer ${REDACTED}` : AUTH_HEADER_BEFORE.test(t.slice(Math.max(0, at - 40), at)) || looksLikeCredential(word) ? `${scheme} ${REDACTED}` : m,
  );
  if (t.includes('://')) t = t.replace(SECRET_URL, `$1${REDACTED}@`);
  t = t.replace(SECRET_KEY, `$1${REDACTED}`);
  return opts.runs === false ? t : maskRuns(t, REDACTED, false, true); // file paths in stack frames stay readable
}
