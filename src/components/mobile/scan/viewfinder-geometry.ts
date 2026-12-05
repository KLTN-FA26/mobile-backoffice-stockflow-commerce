/** A barcode is wide: a landscape window, the size of a label at arm's length. */
export const VIEWFINDER = { width: 280, height: 180 } as const;

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Rect = Point & Size;

/**
 * The part of an `expo-camera` scan result the viewfinder reads. `BarcodeScanningResult` fits it; the fields are
 * optional because not every native path fills them (see `scanCentre`).
 */
export type ScanGeometry = {
  cornerPoints?: readonly Point[];
  bounds?: { origin?: Point; size?: Size };
};

/** One code of a camera frame: its text and where it is. */
export type ScanCandidate = ScanGeometry & { data: string };

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const isPoint = (p: Point | undefined): p is Point => !!p && finite(p.x) && finite(p.y);

/**
 * Where the code is, in the camera view's own points (origin = the view's top-left), or `null` when the result does
 * not say. expo-camera 58 reports view points on both platforms: Android maps ML Kit's image pixels onto the preview
 * (`FILL_CENTER`) and divides by the screen density; iOS asks the preview layer
 * (`transformedMetadataObject`, `resizeAspectFill`). Its own docs warn that `bounds` need not cover the whole code and
 * may be an empty rectangle, so the centre comes from `cornerPoints` (their mean) first and from `bounds` second.
 * `null` covers: no points, non-finite numbers and the all-zero result the iOS ZXing path reports (no geometry).
 */
export function scanCentre({ cornerPoints, bounds }: ScanGeometry): Point | null {
  const corners = (cornerPoints ?? []).filter(isPoint);
  if (corners.length > 0 && corners.some((p) => p.x !== 0 || p.y !== 0)) {
    const sum = corners.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
    return { x: sum.x / corners.length, y: sum.y / corners.length };
  }
  const { origin, size } = bounds ?? {};
  if (isPoint(origin) && size && finite(size.width) && finite(size.height)) {
    if (size.width > 0 && size.height > 0) {
      return { x: origin.x + size.width / 2, y: origin.y + size.height / 2 };
    }
  }
  return null;
}

/** Edges count as inside. */
const contains = (rect: Rect, p: Point) =>
  p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;

const distanceSquared = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/**
 * The code a handheld scanner would read from one camera frame, or `null` to read none of them.
 *
 * - A code whose centre is off the camera picture (`frame`) is never read: it is not on the screen (a neighbouring
 *   row the analysis image still sees past the preview's edge).
 * - With the viewfinder measured, only a code centred inside it can be read (edges count as inside) and, of those,
 *   the one nearest the viewfinder's centre wins. Without the viewfinder yet, the one nearest the picture's centre.
 * - A code without usable geometry cannot be judged: it is read when no located code qualifies, so the scan never
 *   silently stops working (iOS's ZXing path, Expo Go without the Android patch reporting one code per event).
 * - Empty texts are skipped. Nothing is shown to the user when a frame yields nothing.
 */
export function pickAimedCode(
  candidates: readonly ScanCandidate[],
  viewfinder: Rect | null,
  frame: Size | null,
): string | null {
  const picture: Rect | null = frame ? { x: 0, y: 0, ...frame } : null;
  const target = viewfinder ?? picture;
  const aim = target ? { x: target.x + target.width / 2, y: target.y + target.height / 2 } : null;
  let best: { code: string; distance: number } | null = null;
  let unlocated: string | null = null;

  for (const candidate of candidates) {
    const code = candidate.data.trim();
    if (code === "") continue;
    const centre = scanCentre(candidate);
    if (centre === null) {
      unlocated ??= code;
      continue;
    }
    if (picture && !contains(picture, centre)) continue;
    if (viewfinder && !contains(viewfinder, centre)) continue;
    const distance = aim ? distanceSquared(centre, aim) : 0;
    if (best === null || distance < best.distance) best = { code, distance };
  }
  return best?.code ?? unlocated;
}
