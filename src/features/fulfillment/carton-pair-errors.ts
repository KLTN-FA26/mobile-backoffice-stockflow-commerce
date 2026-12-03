/**
 * Mục 6 (SPEC-0212 §1.2): câu báo ngắn cho các lỗi của kiểm thùng một bước (quét LPN + quét mã nhãn vận chuyển) và của
 * việc in nhãn. Chỉ có ở mobile: web chưa có bảng này. Mã chưa biết → `undefined`, bảng của web tiếp tục.
 * Chỗ trống `{x}` / `{lpn}` / `{sku}` chỉ điền khi BE gửi kèm trong `details` (SPEC chỉ nêu `currentVersion` của
 * `LABEL_VOIDED`, `lpn` của `LABEL_ALREADY_BOUND`); BE chưa gửi thì dùng câu không có chỗ trống — không đoán tên khoá.
 */

import { z } from "zod";

import { CARTON_LABEL_SCAN_ERROR_MESSAGES } from "@/constants";
import { CARTON_PAIR_LABELS } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { labelVersionOf } from "@/lib/label-code";

const E = CARTON_PAIR_LABELS.errors;

const detailsSchema = z.object({
  currentVersion: z.number().int().optional(),
  lpn: z.string().optional(),
});

export interface PairErrorState {
  /** Mã vừa quét ở ô dưới — để nêu phiên bản của nhãn cũ (`LABEL_VOIDED`). */
  scannedCode?: string;
}

/** Câu cho mã lỗi mục 6; `undefined` nếu không phải mã của mục 6. */
export function pairErrorMessage(error: unknown, state: PairErrorState = {}): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const parsed = detailsSchema.safeParse(error.details ?? {});
  const details = parsed.success ? parsed.data : {};
  switch (error.code) {
    case "LABEL_SCANNED_AS_LPN":
    case "LPN_SCANNED_AS_LABEL":
    case "LPN_NOT_SCANNED_FIRST":
    case "ORDER_ALREADY_LOADING":
    case "LABEL_NOT_IN_SESSION":
    case "LABEL_CARTON_REMOVED":
    case "LABEL_NOT_PRINTED":
    case "LABEL_NOT_FOR_CARTON":
    case "LOAD_SCAN_NEEDS_SHIPPING_LABEL":
    case "LABEL_REPRINT_NEEDED":
      return E[error.code];
    case "LABEL_VOIDED":
      return E.LABEL_VOIDED(
        state.scannedCode ? labelVersionOf(state.scannedCode) : undefined,
        details.currentVersion,
      );
    case "LABEL_ALREADY_BOUND":
      return E.LABEL_ALREADY_BOUND(details.lpn);
    // Same sentence as web; the session is reloaded by `isStaleCartonCheckError` (web CARTON_CHECK_STALE_ERROR_CODES)
    case "PACKING_SESSION_COMPLETED":
      return CARTON_LABEL_SCAN_ERROR_MESSAGES.PACKING_SESSION_COMPLETED;
    default:
      return undefined;
  }
}

/** Mã mục 6 mà thùng / phiên đã đổi ở nơi khác (chưa in, thùng đã loại) → tải lại phiên. */
export const PAIR_STALE_CODES: ReadonlySet<string> = new Set([
  "LABEL_NOT_PRINTED",
  "LABEL_CARTON_REMOVED",
]);

/**
 * Câu cho ô quét của trạm (SPEC §1.2): như `cartonCheckErrorMessage`, nhưng `CARTON_NOT_IN_TASK` dùng câu ngắn của SPEC
 * (BE đã báo Quản lý kho) thay câu dài của web.
 */
export function pairFieldErrorMessage(error: unknown, fallback: (e: unknown) => string): string {
  if (error instanceof ApiError && error.code === "CARTON_NOT_IN_TASK") return E.CARTON_NOT_IN_TASK;
  return fallback(error);
}
