/**
 * Mục 6 (SPEC-0212 §1.2): câu báo ngắn cho mã nhãn vận chuyển ở xếp xe và ký bàn giao. Chỉ có ở mobile. Mã chưa biết →
 * `undefined`, bảng của web tiếp tục. Chỗ trống `{x}` chỉ điền khi BE gửi kèm `details` (SPEC nêu `currentVersion` của
 * `LABEL_VOIDED`, `labelCodes[]` của `HANDOVER_LABEL_RESCAN_NEEDED`); thiếu thì dùng câu không có chỗ trống.
 */

import { z } from "zod";

import { CARTON_PAIR_LABELS } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { labelVersionOf } from "@/lib/label-code";

const E = CARTON_PAIR_LABELS.errors;
const SHOWN_CODES = 5;

const detailsSchema = z.object({
  currentVersion: z.number().int().optional(),
  labelCodes: z.array(z.string()).optional(),
});

/** Câu cho mã lỗi mục 6 của xếp xe / bàn giao; `undefined` nếu không phải mã của mục 6. */
export function labelScanErrorMessage(error: unknown, scannedCode?: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const parsed = detailsSchema.safeParse(error.details ?? {});
  const details = parsed.success ? parsed.data : {};
  switch (error.code) {
    case "LOAD_SCAN_NEEDS_SHIPPING_LABEL":
    case "LABEL_REPRINT_NEEDED":
    case "LABEL_CARTON_REMOVED":
      return E[error.code];
    case "LABEL_VOIDED":
      return E.LABEL_VOIDED(
        scannedCode ? labelVersionOf(scannedCode) : undefined,
        details.currentVersion,
      );
    case "HANDOVER_LABEL_RESCAN_NEEDED": {
      const codes = details.labelCodes ?? [];
      const more = codes.length - SHOWN_CODES;
      const list = codes.slice(0, SHOWN_CODES).join(", ");
      return E.HANDOVER_LABEL_RESCAN_NEEDED(
        codes.length || undefined,
        more > 0 ? `${list} và ${more} thùng khác` : list,
      );
    }
    default:
      return undefined;
  }
}

/** Kiện in lại nhãn đang trên xe mà chưa quét bản mới: dòng "Còn thiếu" dưới nút bàn giao (cùng câu BE). */
export const rescanBlockerLine = (count: number, codes: readonly string[], more: number): string =>
  E.HANDOVER_LABEL_RESCAN_NEEDED(
    count,
    more > 0 ? `${codes.join(", ")} và ${more} thùng khác` : codes.join(", "),
  );
