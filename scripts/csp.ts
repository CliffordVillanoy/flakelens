// The Content Security Policy of the built page, in one place (DEV-56). vite.config.ts puts CSP into a <meta> tag (works on any host,
// including GitHub Pages); public/_headers sends CSP_HEADER as a real response header on hosts that read that file (Cloudflare Pages).
// frame-ancestors is ignored in a <meta> tag, so it is only in the header version. scripts/headers.test.ts keeps the two in step.
export const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; " +
  "connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";

export const CSP_HEADER = `${CSP}; frame-ancestors 'none'`;
