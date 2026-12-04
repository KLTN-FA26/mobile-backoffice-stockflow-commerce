import type { CycleCountLine } from "./cycle-count-types";

export type CartonScan =
  | { kind: "present"; line: CycleCountLine }
  | { kind: "wrong-location"; line: CycleCountLine }
  | { kind: "unexpected" };

/**
 * Mobile-only (the web counts with a tick per line and no longer classifies scans). One LPN scan while standing at
 * `location` (docs 20 §4.2 b4–b5): a carton on the sheet at that bin → present; on the sheet but at another bin →
 * reported, never counted (a misplacement is the warehouse manager's to resolve); not on the sheet → an unplanned line
 * at the bin being counted.
 */
export function classifyCartonScan(
  lines: readonly CycleCountLine[],
  lpn: string,
  location: string,
): CartonScan {
  const wanted = lpn.trim().toUpperCase();
  const here = location.trim().toUpperCase();
  const line = lines.find((candidate) => candidate.lpn?.toUpperCase() === wanted);
  if (!line) return { kind: "unexpected" };
  return line.locationCode.toUpperCase() === here
    ? { kind: "present", line }
    : { kind: "wrong-location", line };
}
