import { CARTON_PRINT_LABELS } from "@/constants/mobile";

import type { LoadScanPreview } from "./types";
import type { ScanFeedback } from "@/lib/platform/feedback-effects";

const T = CARTON_PRINT_LABELS.tryScan;
const REMOVED = "REMOVED";

/**
 * ONE result line of "Thử quét" on a load (SPEC 04/12 §6.2): `Nhãn C3-V2 · đơn SO-… · xe này` · `Nhãn cũ v1 · … · mới nhất v2` ·
 * `Kiện xe khác (${loadCode})` · `Đây là LPN` · `Không nhận ra mã`. Says only what the BE answered (a missing field drops its
 * part). Green when the label is the latest and the carton is on this vehicle, else red. Nothing is written.
 */
export function loadScanPreviewLine(preview: LoadScanPreview): ScanFeedback {
  if (preview.kind === "UNKNOWN") return { tone: "danger", message: T.unknown };
  if (preview.kind === "LPN") return { tone: "danger", message: T.lpnOnLoad };
  const removed = preview.cartonStatus === REMOVED;
  const order = preview.orderNumber ? T.order(preview.orderNumber) : null;
  const inLoad = preview.inThisContext;
  // An old label only when the BE says it is not the latest AND the code carries a version
  const current = preview.current !== false || preview.scannedVersion == null;
  const latest = preview.currentVersion ?? preview.scannedVersion;
  const version = preview.scannedVersion ?? preview.currentVersion;
  const where = inLoad ? T.inLoad : preview.loadCode ? T.otherLoad(preview.loadCode) : T.notInLoad;
  const parts = current
    ? [
        preview.packageNo != null && version != null
          ? T.labelVersioned(preview.packageNo, version)
          : T.labelPlain,
        order,
        where,
      ]
    : [
        T.labelOld(preview.scannedVersion ?? 0),
        order,
        latest != null ? T.labelOldLatest(latest) : null,
        where,
      ];
  if (removed) parts.push(T.removed);
  return {
    tone: inLoad && current && !removed ? "positive" : "danger",
    message: parts.filter((part): part is string => !!part).join(" · "),
  };
}
