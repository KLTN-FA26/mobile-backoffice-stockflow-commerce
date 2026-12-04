/**
 * Putaway, one scan input (owner, 2026-12-04; as the picking station's `pick-scan.ts`): the worker scans the carton's LPN
 * and the bin in any order and the code tells which one it is. PURE: only reads what a code looks like; whether it is the
 * right carton / a bin that takes it stays the BE's (`PUTAWAY_LPN_MISMATCH`, `LOCATION_NOT_FOUND`,
 * `CARTON_DOES_NOT_FIT_BIN`, `PUTAWAY_CARTON_NOT_ON_TRIP`…).
 */

export type PutawayCodeKind = "lpn" | "location" | "unknown";

/**
 * LPN-shaped: the BE numbers cartons `LPN-yyyyMMdd-nnnnnn`, and cartons made before that sequence carry other codes, so the
 * only shape taken as an LPN is the `LPN` prefix (as `classifyCartonScan`). No bin code starts with it (a bin code is
 * `<kệ>-<tầng>-<ô>` of the warehouse map).
 */
const LPN_SHAPE = /^LPN/i;

const same = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

/**
 * What a scanned code is: the LPN of a carton of the task / trip (`knownLpns`), or anything LPN-shaped (a wrong carton:
 * still taken as the LPN, the BE refuses it and the worker hears which carton to scan) → `lpn`; any other code → a bin
 * (`location`); a blank code → `unknown`.
 */
export function classifyPutawayCode(
  code: string,
  knownLpns: readonly (string | null | undefined)[],
): PutawayCodeKind {
  const text = code.trim();
  if (text === "") return "unknown";
  if (knownLpns.some((lpn) => !!lpn && same(lpn, text))) return "lpn";
  return LPN_SHAPE.test(text) ? "lpn" : "location";
}

/** The two codes of a putaway and which one the next scan should be. */
export type PutawayHeld = { lpn: string; locationCode: string };
export const EMPTY_HELD: PutawayHeld = { lpn: "", locationCode: "" };

export type PutawayNext = "lpn" | "location" | "send";

/** The code still missing; `send` when both are held (the second scan sends, or the button after a failed send). */
export function nextPutawayCode(held: PutawayHeld): PutawayNext {
  if (!held.lpn) return "lpn";
  return held.locationCode ? "send" : "location";
}

/** Takes a scanned code into the held pair: an LPN replaces the LPN, anything else replaces the bin. */
export function holdCode(held: PutawayHeld, kind: "lpn" | "location", code: string): PutawayHeld {
  return kind === "lpn" ? { ...held, lpn: code } : { ...held, locationCode: code };
}
