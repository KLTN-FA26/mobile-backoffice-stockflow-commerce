import type { Point, ScanCandidate } from "./viewfinder-geometry";
import type { BarcodeScanningResult } from "expo-camera";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isPoint = (value: unknown): value is Point =>
  isObject(value) && typeof value.x === "number" && typeof value.y === "number";

function toCandidate(value: unknown): ScanCandidate | null {
  if (!isObject(value) || typeof value.data !== "string") return null;
  const cornerPoints = Array.isArray(value.cornerPoints) ? value.cornerPoints.filter(isPoint) : [];
  const { bounds } = value;
  const origin = isObject(bounds) && isPoint(bounds.origin) ? bounds.origin : undefined;
  const size =
    isObject(bounds) &&
    isObject(bounds.size) &&
    typeof bounds.size.width === "number" &&
    typeof bounds.size.height === "number"
      ? { width: bounds.size.width, height: bounds.size.height }
      : undefined;
  return { data: value.data, cornerPoints, bounds: { origin, size } };
}

/**
 * Every code the camera read in one frame. The app's Android build patches expo-camera to send them all in `barcodes`
 * (stock expo-camera sends the first code of the frame only; see `.claude/rules/scanning.md`). Without that field
 * (iOS, which sends one event per code, or Expo Go) the event's own code is the frame's only candidate.
 */
export function frameCandidates(result: BarcodeScanningResult): ScanCandidate[] {
  const all: unknown = "barcodes" in result ? result.barcodes : undefined;
  if (Array.isArray(all)) {
    const candidates = all.map(toCandidate).filter((c): c is ScanCandidate => c !== null);
    if (candidates.length > 0) return candidates;
  }
  return [result];
}
