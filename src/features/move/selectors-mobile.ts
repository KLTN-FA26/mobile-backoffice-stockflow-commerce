/**
 * Mobile-only selectors of the single-destination move form and the carton finder (web moved to a per-carton table and
 * dropped these, 2026-12).
 */
import { isInWarehouse, normalizeLocation } from "./selectors";

import type { Carton, ScannedCarton } from "./types";

/** LPN đã ở sẵn vị trí đích — BE từ chối cả lệnh (requireMovableBetween → 422 VALIDATION_FAILED, docs 11 BR-01). */
export function cartonsAlreadyAt(cartons: readonly ScannedCarton[], toLocation: string): string[] {
  const to = normalizeLocation(toLocation);
  if (to === "") return [];
  return cartons
    .filter((carton) => carton.locationCode && normalizeLocation(carton.locationCode) === to)
    .map((carton) => carton.lpn);
}

/**
 * Dữ liệu dẫn xuất của danh sách thùng cho form: vị trí hiện tại (`here`, để đánh dấu trên bản đồ và bỏ khỏi gợi ý),
 * thùng đã ở sẵn đích, tập LPN, và các dòng cần đánh dấu đỏ — thùng ở sẵn đích + thùng BE vừa từ chối (chỉ khi còn trong
 * danh sách).
 */
export function cartonMarks(
  cartons: readonly ScannedCarton[],
  toLocation: string,
  rejectedLpn: string | undefined,
) {
  const here = cartons.flatMap((carton) => (carton.locationCode ? [carton.locationCode] : []));
  const alreadyAt = cartonsAlreadyAt(cartons, toLocation);
  const inList = new Set(cartons.map((carton) => carton.lpn));
  const rejected = rejectedLpn && inList.has(rejectedLpn) ? [rejectedLpn] : [];
  return { here, alreadyAt, inList, flagged: new Set([...alreadyAt, ...rejected]) };
}

/** Ô tìm thùng: mã vị trí của kho tab (`HCM-…`) → lọc theo vị trí, còn lại là SKU. Rỗng → không tìm. */
export function cartonSearchParams(
  term: string,
  prefix: string,
): { location: string } | { sku: string } | null {
  const value = term.trim().toUpperCase();
  if (value === "") return null;
  return isInWarehouse(value, prefix) ? { location: value } : { sku: value };
}

/** Thùng của tab: BE liệt kê mọi kho người dùng được phân — bộ tìm chỉ giữ thùng trong kho đang làm việc. */
export function cartonsInWarehouse(cartons: readonly Carton[], prefix: string): Carton[] {
  return cartons.filter(
    (carton) => carton.locationCode && isInWarehouse(carton.locationCode, prefix),
  );
}
