import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// DEV-46 (UI/UX): the search boxes showed focus by their border colour only. They now draw the same 2px ring as the other fields.
// The real contrast check (3:1, both themes) runs in the browser: e2e/a11y.spec.ts, "search boxes show a focus ring".
const RING = ['focus-within:outline-2', 'focus-within:outline-offset-2', 'focus-within:outline-ring'];

it('every search box (Tests, Groups, the log viewer) draws the focus ring, not only a border colour', () => {
  for (const f of ['src/ui/screens/Tests.tsx', 'src/ui/screens/Groups.tsx', 'src/ui/components/LogViewer.tsx']) {
    const src = readFileSync(f, 'utf8');
    const label = src.split('\n').find((l) => l.includes('<label') && l.includes('focus-within:border-link'));
    expect(label, f).toBeDefined();
    for (const cls of RING) expect(label, `${f}: ${cls}`).toContain(cls);
  }
});
