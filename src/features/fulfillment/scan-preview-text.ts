import { CARTON_PRINT_LABELS } from "@/constants/mobile";

import type { ScanPreview } from "./carton-check-types";
import type { ScanFeedback } from "@/lib/platform/feedback-effects";

const T = CARTON_PRINT_LABELS.tryScan;
const REMOVED = "REMOVED";

/**
 * ONE result line of "Thử quét" at the carton station (SPEC 04/12 §6.1): `LPN · thùng C3 · đơn SO-… · phiên này` · `Nhãn C3-V2 ·
 * … · mới nhất` · `Nhãn cũ v1 · … · mới nhất v2` · `Thùng đã loại` · `Không thuộc phiên này` · `Không nhận ra mã`. Says only what
 * the BE answered (a missing field drops its part). Green when the code is right and in use (latest, of this session, carton not
 * removed), else red. Nothing is written.
 */
export function scanPreviewLine(preview: ScanPreview): ScanFeedback {
  if (preview.kind === "UNKNOWN") return { tone: "danger", message: T.unknown };
  const removed = preview.cartonStatus === REMOVED;
  const carton = preview.packageNo == null ? null : T.carton(preview.packageNo);
  const order = preview.orderNumber ? T.order(preview.orderNumber) : null;
  const inSession = preview.inThisContext;
  const context = inSession ? T.inSession : T.notInSession;
  let parts: (string | null)[];
  let current = true;

  if (preview.kind === "LPN") {
    parts = [T.lpn, carton, order, context];
  } else {
    // An old label only when the BE says it is not the latest AND the code carries a version
    current = preview.current !== false || preview.scannedVersion == null;
    const version = preview.scannedVersion ?? preview.currentVersion;
    const latest = preview.currentVersion ?? preview.scannedVersion;
    parts = current
      ? [
          preview.packageNo != null && version != null
            ? T.labelVersioned(preview.packageNo, version)
            : T.labelPlain,
          order,
          T.labelLatest,
          inSession ? null : T.notInSession,
        ]
      : [
          T.labelOld(preview.scannedVersion ?? 0),
          carton,
          order,
          latest != null ? T.labelOldLatest(latest) : null,
          inSession ? null : T.notInSession,
        ];
  }
  if (removed) parts.push(T.removed);
  return {
    tone: inSession && current && !removed ? "positive" : "danger",
    message: parts.filter((part): part is string => !!part).join(" · "),
  };
}
