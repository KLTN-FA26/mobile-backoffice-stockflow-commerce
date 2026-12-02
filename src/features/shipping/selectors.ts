/**
 * Shipping — selector thuần: đối soát biên bản với kiện đã quét (docs 09 §4.1 bước 3, BR-03).
 */

import type { Load, LoadParcel, LoadShipment } from "./types";

export function isParcelLoaded(parcel: LoadParcel): boolean {
  return parcel.loaded;
}

/** Lô đủ kiện khi mọi kiện của nó đã lên xe (và có ít nhất một kiện). */
export function isShipmentComplete(shipment: LoadShipment): boolean {
  return shipment.packageCount > 0 && shipment.loadedCount >= shipment.packageCount;
}

export function missingParcels(shipment: LoadShipment): LoadParcel[] {
  return shipment.packages.filter((parcel) => !parcel.loaded);
}

export interface LoadReconciliation {
  expected: number;
  loaded: number;
  /** 0..100, làm tròn xuống — 100 chỉ khi đủ kiện. */
  progress: number;
  /** Lô còn thiếu kiện. */
  incompleteShipments: LoadShipment[];
}

export function reconcileLoad(
  load: Pick<Load, "expectedPackageCount" | "loadedPackageCount" | "shipments">,
): LoadReconciliation {
  const expected = load.expectedPackageCount;
  const loaded = load.loadedPackageCount;
  return {
    expected,
    loaded,
    progress: expected === 0 ? 0 : Math.min(100, Math.floor((loaded / expected) * 100)),
    incompleteShipments: load.shipments.filter((shipment) => !isShipmentComplete(shipment)),
  };
}

/**
 * Mã của kiện đang nằm trên xe của chuyến — mã nhãn (`labelCode`, và mã nhãn vận chuyển `labelBarcode` từ mục 6) — để bỏ
 * khỏi danh sách "quét không thành công". BE cũ chưa có `labelBarcode` thì còn LPN (docs 08 §4.3 bước 6).
 */
export function loadedLabelCodes(load: Pick<Load, "shipments">): string[] {
  return load.shipments.flatMap((shipment) =>
    shipment.packages.filter(isParcelLoaded).flatMap((parcel) => [
      parcel.labelCode,
      // Mục 6: xếp xe quét mã nhãn vận chuyển; kiện in lại chưa quét bản mới chưa tính là "đã lên xe" theo mã nhãn mới
      ...(parcel.labelBarcode && !parcel.needsRescan ? [parcel.labelBarcode] : []),
      // The LPN only on a BE without mục 6 (it took the LPN); now the LPN is refused and must stay in the rejected list
      ...(parcel.lpn && !parcel.labelBarcode ? [parcel.lpn] : []),
    ]),
  );
}

/** Kiện có mã nhãn hoặc LPN này đang nằm trên xe của chuyến (so không phân biệt hoa thường như BE). */
export function isLabelLoaded(load: Pick<Load, "shipments">, labelCode: string): boolean {
  const wanted = labelCode.toUpperCase();
  return loadedLabelCodes(load).some((code) => code.toUpperCase() === wanted);
}

export function findShipmentByCode(
  load: Pick<Load, "shipments">,
  code: string,
): LoadShipment | undefined {
  return load.shipments.find((shipment) => shipment.code === code);
}

/**
 * Nhãn kho từ mã + tên BE trả cạnh `warehouseId` (#286): "HN · Kho Hà Nội"; chỉ có tên → tên; BE cũ chưa trả → null
 * (ô ghi "—", không bao giờ hiện UUID thô). Không tải danh mục kho chỉ để hiện tên.
 */
export function warehouseRefLabel(ref: {
  warehouseCode?: string | null;
  warehouseName?: string | null;
}): string | null {
  if (!ref.warehouseName) return ref.warehouseCode ?? null;
  return ref.warehouseCode ? `${ref.warehouseCode} · ${ref.warehouseName}` : ref.warehouseName;
}
