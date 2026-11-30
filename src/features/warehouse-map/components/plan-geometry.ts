/**
 * Drawing constants and label fitting of the 2D plan, ported from web `components/map/shape-utils.ts` (a component file, so
 * not in the manifest). The plan's `viewBox` is in metres (docs 06 §5: `MapUnit.M`).
 */

import type { SemanticTone } from "@/lib/status-map";
import type { ColorToken } from "@/lib/tokens";

/** Stroke widths in metres. */
export const LINE = { thin: 0.06, base: 0.12, bold: 0.22, wall: 0.3 } as const;
export const LABEL_SIZE = 0.8;
/** Margin around the frame (m) — room for the metre ruler on the top and left edges. */
export const PAD = 1.4;
/** Ruler text size (m) — smaller than shelf labels. */
export const RULER_TEXT = 0.55;

/** Below this size (m) a label cannot be read at the fit zoom → hidden (the list still names the place). */
const MIN_LABEL = 0.32;
/** Average monospace character width relative to the font size. */
const CHAR_WIDTH = 0.62;

/**
 * Code font size that fits the box: never above `LABEL_SIZE`, never past the short side or the length; a standing box
 * (clearly taller) turns the text vertical. Too small → `null` (no label).
 */
export function fitLabel(
  text: string,
  w: number,
  h: number,
): { size: number; vertical: boolean } | null {
  const vertical = h > w * 1.4;
  const long = vertical ? h : w;
  const short = vertical ? w : h;
  const size = Math.min(
    LABEL_SIZE,
    short * 0.62,
    (long * 0.9) / (Math.max(text.length, 1) * CHAR_WIDTH),
  );
  return size < MIN_LABEL ? null : { size, vertical };
}

/** Grid lines every `step` metres strictly inside `extent`. */
export const gridStops = (extent: number, step: number): number[] =>
  Array.from({ length: Math.max(0, Math.ceil(extent / step) - 1) }, (_, i) => (i + 1) * step);

/** Status tone → the dot token the plan paints with (same scale as `<StatusDot>`, web `tone.ts`). */
export const TONE_TOKEN: Record<SemanticTone, ColorToken> = {
  positive: "dot-positive",
  info: "dot-info",
  warning: "dot-warning",
  danger: "dot-danger",
  special: "dot-special",
  neutral: "neutral",
  muted: "muted",
};
