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
  /** Shaped like an LPN but no carton of the session: still sent to `carton-checks`, the BE refuses it and tells the manager. */
  | { kind: "foreignLpn" }
  /** Neither an LPN-shaped code nor a label of the session: refused here in one short sentence, nothing sent. */
  | { kind: "unknown" };

/**
 * LPN-shaped: the BE numbers cartons `LPN-yyyyMMdd-nnnnnn`, and cartons made before that sequence carry other codes, so the
 * only shape taken as an LPN is the `LPN` prefix. Docs 08 §4.2 edge case (WF4-LPN-FOREIGN): a carton that is not this
 * order's is refused by the BE (`CARTON_NOT_IN_TASK`), which also tells the warehouse manager — so it must be sent.
 */
const LPN_SHAPE = /^LPN/i;

/** An LPN wins over a label, as in the BE (`LPN_SCANNED_AS_LABEL` is checked first). */
export function classifyCartonScan(code: string, cartons: readonly Carton[]): CartonScanResult {
  const carton = findCarton({ cartons: [...cartons] }, code);
  if (carton) return { kind: "lpn", carton };
  const label = labelCodeOf(code);
  const ofSession = cartons.some((c) => !!c.labelCode && labelCodeOf(c.labelCode) === label);
  if (ofSession) return { kind: "label" };
  return LPN_SHAPE.test(code.trim()) ? { kind: "foreignLpn" } : { kind: "unknown" };
}
