/**
 * Module 06 — bản đồ kho, base `/api/v1` (BE `LayoutController`). Mobile chỉ xem:
 *
 *   GET  /warehouses/{id}/layout                → WarehouseLayout            (warehouse-locations:READ)
 *
 * Danh mục kho, sửa bản đồ, đổi trạng thái và in nhãn là việc của Quản lý kho trên web (D3, D4).
 */

import { api } from "@/lib/api/client";

import { warehouseLayoutDto } from "./schemas";

import type { WarehouseLayout } from "./types";

export const WAREHOUSES_PATH = "/warehouses";
const id = (value: string) => encodeURIComponent(value);
export const warehouseLayoutPath = (warehouseId: string) =>
  `${WAREHOUSES_PATH}/${id(warehouseId)}/layout`;

export async function getWarehouseLayout(
  warehouseId: string,
  signal?: AbortSignal,
): Promise<WarehouseLayout> {
  const { data } = await api.get<unknown>(warehouseLayoutPath(warehouseId), { signal });
  return warehouseLayoutDto.parse(data);
}
