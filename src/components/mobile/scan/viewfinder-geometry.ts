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

/** A result may sit a little past the picture's edge (a code half out of frame); farther means "not view points". */
const FRAME_TOLERANCE = 0.1;

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const isPoint = (p: Point | undefined): p is Point => !!p && finite(p.x) && finite(p.y);

/**
 * Where the code is, in the camera view's own points (origin = the view's top-left), or `null` when the result does
 * not say. expo-camera 58 reports view points on both platforms: Android maps ML Kit's image pixels onto the preview
 * (`FILL_CENTER`) and divides by the screen density; iOS asks the preview layer
 * (`transformedMetadataObject`, `resizeAspectFill`). Its own docs warn that `bounds` need not cover the whole code and
 * may be an empty rectangle, so the centre comes from `cornerPoints` (their mean) first and from `bounds` second.
 * `null` also covers: no points, non-finite numbers, the all-zero result the iOS ZXing path reports (no geometry),
 * and a result whose centre is far outside the view (a different coordinate space, such as raw image pixels).
 */
export function scanCentre(result: ScanGeometry, frame: Size | null): Point | null {
  const centre = centreOf(result);
  if (centre === null) return null;
  if (frame !== null) {
    const marginX = frame.width * FRAME_TOLERANCE;
    const marginY = frame.height * FRAME_TOLERANCE;
    const inView =
      centre.x >= -marginX &&
      centre.x <= frame.width + marginX &&
      centre.y >= -marginY &&
      centre.y <= frame.height + marginY;
    if (!inView) return null;
  }
  return centre;
}

function centreOf({ cornerPoints, bounds }: ScanGeometry): Point | null {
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

/**
 * A handheld scanner reads what is in its aiming window: the code's centre must lie inside the viewfinder (edges
 * count as inside). Without the viewfinder or the picture measured yet, or with a result that has no usable geometry,
 * the code is taken: the scan never silently stops working, and nothing is shown to the user either way.
 */
export function isInViewfinder(
  result: ScanGeometry,
  viewfinder: Rect | null,
  frame: Size | null,
): boolean {
  if (viewfinder === null) return true;
  const centre = scanCentre(result, frame);
  if (centre === null) return true;
  return (
    centre.x >= viewfinder.x &&
    centre.x <= viewfinder.x + viewfinder.width &&
    centre.y >= viewfinder.y &&
    centre.y <= viewfinder.y + viewfinder.height
  );
}
