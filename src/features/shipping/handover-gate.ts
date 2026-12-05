/**
 * Shipping — vì sao nút "Xác nhận bàn giao" đang khoá (R7: lý do nói ngay dưới nút, không chỉ ở `title`). Cùng các điều kiện
 * mà BE kiểm khi bàn giao (docs 09 BR-18: bàn giao là tất cả hoặc không; BE-2 04/12/2026, không quét): chuyến có lô, có mã vận
 * đơn / tài xế / biển số, không còn thùng cần in lại nhãn, bộ chứng từ đã in cho đúng nội dung chuyến hiện tại, mọi đơn trên xe
 * được phép đi (BE tính lại `handoverWarnings` ở mỗi lần đọc chuyến đã đặt xe). Hàm thuần. Mobile không in bộ (MOB-LINK): "chưa in"
 * và "đã đổi" chỉ là dòng chữ. Bỏ so với web: không còn `unscanned`, `unloadPending` (BE-2 bỏ quét và dỡ kiện).
 */

import { SHIPPING_LIMITS } from "@/constants";

import { hasWaybill } from "./ftl-selectors";

import type { HandoverWarning, Load } from "./types";

// Mobile: web `@/components/shared/ParcelCode` `parcelDisplayCode` — the code on the shipping label: its barcode
// (mục 6), else the carton's LPN, else its label code.
const parcelDisplayCode = (parcel: {
  labelBarcode?: string | null;
  lpn?: string | null;
  labelCode: string;
}) => parcel.labelBarcode || parcel.lpn || parcel.labelCode;

export type HandoverBlocker =
  | { kind: "empty" }
  /** Chưa có mã vận đơn (BR-23): BE từ chối 409 LOAD_WAYBILL_MISSING. */
  | { kind: "waybill" }
  /** Chưa có tên tài xế: BE 409 LOAD_DRIVER_MISSING. */
  | { kind: "driver" }
  /** Chưa có biển số: BE 409 LOAD_PLATE_MISSING. */
  | { kind: "plate" }
  /** Còn `count` thùng cần in lại nhãn; `codes` là vài mã đầu, `more` là số thùng còn lại không liệt kê (BE 409 LABEL_REPRINT_NEEDED). */
  | { kind: "reprint"; count: number; codes: readonly string[]; more: number }
  /** Chưa in bộ chứng từ (BE 409 LOAD_DOCUMENTS_NOT_PRINTED). */
  | { kind: "documents" }
  /** Chuyến đã đổi sau lần in (BE 409 LOAD_DOCUMENTS_OUTDATED). */
  | { kind: "documentsOutdated" }
  | { kind: "order"; order: HandoverWarning };

// Web (05/12): the gate also runs on the partial state `allowedLoadActions` gets, so every field but the count is optional.
type GateLoad = Pick<Load, "shipmentCount"> &
  Partial<
    Pick<
      Load,
      | "shipments"
      | "handoverWarnings"
      | "waybillNo"
      | "driverName"
      | "vehiclePlate"
      | "documentPack"
    >
  >;

export function handoverBlockers(load: GateLoad): HandoverBlocker[] {
  const blockers: HandoverBlocker[] = [];
  if (load.shipmentCount === 0) blockers.push({ kind: "empty" });
  if (!hasWaybill(load)) blockers.push({ kind: "waybill" });
  if (!load.driverName) blockers.push({ kind: "driver" });
  if (!load.vehiclePlate) blockers.push({ kind: "plate" });
  const reprint = (load.shipments ?? [])
    .flatMap((shipment) => shipment.packages)
    .filter((parcel) => parcel.needsReprint);
  if (reprint.length > 0) {
    const shown = reprint.slice(0, SHIPPING_LIMITS.unscannedListed).map(parcelDisplayCode);
    blockers.push({
      kind: "reprint",
      count: reprint.length,
      codes: shown,
      more: reprint.length - shown.length,
    });
  }
  if (!load.documentPack) blockers.push({ kind: "documents" });
  else if (!load.documentPack.current) blockers.push({ kind: "documentsOutdated" });
  for (const order of load.handoverWarnings ?? []) blockers.push({ kind: "order", order });
  return blockers;
}
