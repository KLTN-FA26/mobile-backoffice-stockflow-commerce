import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createQueryKeys } from "@/lib/api/query-factory";

import { getWarehouseLayout } from "./api";
import { getLocationSummary } from "./api-cartons";

/** Bản đồ theo kho — mọi thao tác sửa bản đồ làm mới đúng kho đó. */
export const warehouseLayoutKeys = {
  all: ["warehouse-map", "layout"] as const,
  of: (warehouseId: string) => [...warehouseLayoutKeys.all, warehouseId] as const,
};

export function useWarehouseLayout(warehouseId: string | null, enabled = true) {
  return useQuery({
    queryKey: warehouseLayoutKeys.of(warehouseId ?? ""),
    queryFn: ({ signal }) => getWarehouseLayout(warehouseId ?? "", signal),
    enabled: enabled && Boolean(warehouseId),
    ...QUERY_TIMES.detail,
  });
}

/** Một vị trí đang chứa gì (panel chi tiết của danh sách vị trí) — theo SKU, lô, trạng thái tồn. */
export const locationSummaryKeys = createQueryKeys("warehouse-map-location-summary");

export function useLocationSummary(locationCode: string, enabled: boolean) {
  return useQuery({
    queryKey: locationSummaryKeys.detail(locationCode),
    queryFn: ({ signal }) => getLocationSummary(locationCode, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}
