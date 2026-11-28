import { describe, it, expect } from 'vitest';
import { MAX_EVIDENCE_CHARS, classifyFailure, verifyEvidence } from './classify';
import { redactSecrets } from '../group/normalize';

// DEV-51, M-3: evidence is quoted raw (verifyEvidence compares it with the raw log) and masked where it is shown. The cut at
// MAX_EVIDENCE_CHARS used to land inside a token and leave a prefix short enough for the mask to skip. The fake token is built
// at run time, so no key-shaped literal is stored here.
const TOKEN = ['gh', 'p_'].join('') + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'; // 40 characters
const RULE = 'Timeout 30000ms exceeded while waiting for locator'; // a timing rule matches this line

const lineWith = (offset: number) => {
  // the token starts at `offset`, so the cut at 300 falls inside it for offsets 261..299
  const head = (RULE + ' ').padEnd(offset, '.');
  return `${head.slice(0, offset - 1)} ${TOKEN} end`;
};

describe('evidence cut', () => {
  it('a token that straddles the cut leaves no piece of itself, at every offset', () => {
    for (let offset = 262; offset <= 300; offset++) {
      const line = lineWith(offset);
      expect(line.indexOf(TOKEN), String(offset)).toBeGreaterThan(MAX_EVIDENCE_CHARS - TOKEN.length);
      const r = classifyFailure({ message: line, stack: '' });
      expect(r.evidence.length, String(offset)).toBeGreaterThan(0);
      for (const e of r.evidence) {
        for (let n = 4; n <= TOKEN.length; n++) expect(e.text, `${offset}: ${n} characters`).not.toContain(TOKEN.slice(0, n).replace(/^ghp_/, 'ghp_'));
        expect(redactSecrets(e.text), String(offset)).not.toContain(TOKEN.slice(4, 12));
      }
    }
  });

  it('the shortened quote is still a real part of the log line, so the chip says "Quoted from the log"', () => {
    const line = lineWith(285);
    const r = classifyFailure({ message: line, stack: '' });
    expect(verifyEvidence(line, r.evidence)).toEqual(r.evidence.map(() => true));
  });

  it('a line with no token is cut as before, at 300 characters', () => {
    const line = RULE + ' ' + 'word '.repeat(100);
    const r = classifyFailure({ message: line, stack: '' });
    expect(r.evidence[0]!.text.length).toBeLessThanOrEqual(MAX_EVIDENCE_CHARS);
    expect(r.evidence[0]!.text.length).toBeGreaterThan(MAX_EVIDENCE_CHARS - 6);
  });

  it('a cut that falls on a space or a punctuation mark keeps everything before it', () => {
    const line = (RULE + ' x').padEnd(MAX_EVIDENCE_CHARS, ' ') + 'more';
    expect(classifyFailure({ message: line, stack: '' }).evidence[0]!.text).toBe((RULE + ' x').trim());
  });
});
