/**
 * Carton check, one scan input for the whole session (owner, 2026-12-03; as the picking station's `pick-scan.ts`): the
 * worker scans a carton's LPN, then the codes on shipping labels one after another; every label is checked against the
 * LAST LPN scanned, and another LPN switches the carton. PURE: only tells what a code is by the cartons of the session;
 * whether a label is the right one (`LABEL_NOT_FOR_CARTON`, `LABEL_VOIDED`, `LABEL_REPRINT_NEEDED`…) stays the BE's.
 */

import { labelCodeOf } from "@/lib/label-code";

import { findCarton } from "./carton-check-selectors";

import type { Carton } from "./carton-check-types";

export type CartonScanResult =
  /** The LPN of a carton of the session: it becomes the current carton. */
  | { kind: "lpn"; carton: Carton }
  /** A shipping-label code of one of the session's cartons (any version): sent for the current carton. */
  | { kind: "label" }
  /** Neither: refused here in one short sentence, nothing sent. */
  | { kind: "unknown" };

/** An LPN wins over a label, as in the BE (`LPN_SCANNED_AS_LABEL` is checked first). */
export function classifyCartonScan(code: string, cartons: readonly Carton[]): CartonScanResult {
  const carton = findCarton({ cartons: [...cartons] }, code);
  if (carton) return { kind: "lpn", carton };
  const label = labelCodeOf(code);
  const ofSession = cartons.some((c) => !!c.labelCode && labelCodeOf(c.labelCode) === label);
  return ofSession ? { kind: "label" } : { kind: "unknown" };
}
