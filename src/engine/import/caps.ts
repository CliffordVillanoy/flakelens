import { cutAtBoundary } from '../group/normalize';

// DEV-54 / SC-2. Length caps for text read from a report, so one hostile or broken file cannot make every export and every
// render slow. Applied at import by both importers, before the text is hashed or stored. A cut never leaves a piece of a token
// (cutAtBoundary), so masking, which runs where the text is shown, still recognises what is left.
export const TEXT_CAPS = { title: 2_000, file: 1_000, suite: 500, project: 200, text: 100_000 } as const;

/** Cuts texts to their caps and counts the cuts, for the one "text was shortened" notice. */
export function textCapper() {
  let shortened = 0;
  return {
    cut(text: string, max: number): string {
      if (text.length <= max) return text;
      shortened++;
      return cutAtBoundary(text, max);
    },
    get shortened() {
      return shortened;
    },
  };
}
