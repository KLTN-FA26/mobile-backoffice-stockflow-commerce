import { useQuery } from "@tanstack/react-query";

import { INVENTORY_QUERY_KEYS } from "@/constants/inventory";

import { createInfiniteListQuery } from "@/lib/api/infinite-query";
import { createQueryKeys } from "@/lib/api/query-factory";

import {
  getAdjustment,
  getAtp,
  getStockLevels,
  listAdjustments,
  listMovements,
  listReservations,
  listWarehouseStockItems,
} from "./api";
import {
  atpInput,
  reservationListInput,
  stockLevelsInput,
  warehouseStockItemsInput,
} from "./stock-schemas";

import type {
  AdjustmentListParams,
  MovementListParams,
  ReservationListParams,
  WarehouseStockItemsParams,
} from "./types";
import type { z } from "zod";

// Mobile: web keys these by `useAppStore.warehouseId`, a store field the app never sets; mobile's store has none.
const NO_STORE_WAREHOUSE: string | null = null;

export const adjustmentKeys = {
  all: [INVENTORY_QUERY_KEYS.adjustments] as const,
  list: (params: AdjustmentListParams, warehouseId: string | null) =>
    [...adjustmentKeys.all, "list", warehouseId, params] as const,
  detail: (id: string, warehouseId: string | null) =>
    [...adjustmentKeys.all, "detail", warehouseId, id] as const,
};

export const movementKeys = {
  all: [INVENTORY_QUERY_KEYS.movements] as const,
  list: (params: MovementListParams, warehouseId: string | null) =>
    [...movementKeys.all, "list", warehouseId, params] as const,
};

/** `enabled` false khi người xem không có quyền đọc lịch sử (panel thùng) — không gọi API vô ích. */
export function useMovements(params: MovementListParams, enabled = true) {
  const warehouseId = NO_STORE_WAREHOUSE;
  return useQuery({
    queryKey: movementKeys.list(params, warehouseId),
    queryFn: ({ signal }) => listMovements(params, signal),
    enabled,
    placeholderData: (previous, query) =>
      query?.queryKey[2] === warehouseId ? previous : undefined,
  });
}

export function useAdjustments(params: AdjustmentListParams) {
  const warehouseId = NO_STORE_WAREHOUSE;
  return useQuery({
    queryKey: adjustmentKeys.list(params, warehouseId),
    queryFn: ({ signal }) => listAdjustments(params, signal),
    placeholderData: (previous, query) =>
      query?.queryKey[2] === warehouseId ? previous : undefined,
  });
}

export function useAdjustment(id: string) {
  const warehouseId = NO_STORE_WAREHOUSE;
  return useQuery({
    queryKey: adjustmentKeys.detail(id, warehouseId),
    queryFn: ({ signal }) => getAdjustment(id, signal),
    enabled: Boolean(id),
  });
}

// ── Inventory overview reads (SCRUM-438) ─────────────────────────────────────────────────────
// Keys hold the normalised wire params (upper-cased SKU, blanks dropped, lists comma-joined), so
// equivalent inputs share one cache entry. Stock keys sit under the shared stock root, which an
// adjustment approval already invalidates. Nothing is requested until its lookup values parse.

export const stockKeys = {
  all: [INVENTORY_QUERY_KEYS.stock] as const,
  levels: (sku: string | null, warehouseId: string | null) =>
    [...stockKeys.all, "levels", warehouseId, sku] as const,
  warehouseItems: (
    params: z.output<typeof warehouseStockItemsInput> | null,
    warehouseId: string | null,
  ) =>
    [
      ...stockKeys.all,
      "warehouse-items",
      warehouseId,
      params?.warehouseId ?? null,
      params,
    ] as const,
  atp: (sku: string | null, warehouseCode: string | null, warehouseId: string | null) =>
    [...stockKeys.all, "atp", warehouseId, sku, warehouseCode] as const,
};

export const stockReservationKeys = {
  all: [INVENTORY_QUERY_KEYS.reservations] as const,
  list: (params: z.output<typeof reservationListInput> | null, warehouseId: string | null) =>
    [...stockReservationKeys.all, "list", warehouseId, params] as const,
};

function normalised<S extends z.ZodType>(schema: S, input: z.input<S>): z.output<S> | null {
  const parsed = schema.safeParse(input);
  return parsed.success ? parsed.data : null;
}

export function useStockLevels(sku: string) {
  const warehouseId = NO_STORE_WAREHOUSE;
  const params = normalised(stockLevelsInput, { sku });
  return useQuery({
    queryKey: stockKeys.levels(params?.sku ?? null, warehouseId),
    queryFn: ({ signal }) => getStockLevels({ sku }, signal),
    enabled: params !== null,
  });
}

export function useWarehouseStockItems(input: WarehouseStockItemsParams) {
  const warehouseId = NO_STORE_WAREHOUSE;
  const params = normalised(warehouseStockItemsInput, input);
  return useQuery({
    queryKey: stockKeys.warehouseItems(params, warehouseId),
    queryFn: ({ signal }) => listWarehouseStockItems(input, signal),
    enabled: params !== null,
  });
}

/** Always scoped to one warehouse code: the backend's system-wide ATP skips warehouse scope. */
export function useAtp(input: { sku: string; warehouse: string }) {
  const warehouseId = NO_STORE_WAREHOUSE;
  const params = normalised(atpInput, input);
  const scoped = params?.warehouse ? params : null;
  return useQuery({
    queryKey: stockKeys.atp(scoped?.sku ?? null, scoped?.warehouse ?? null, warehouseId),
    queryFn: ({ signal }) => getAtp(input, signal),
    enabled: scoped !== null,
  });
}

export function useReservations(input: ReservationListParams) {
  const warehouseId = NO_STORE_WAREHOUSE;
  const params = normalised(reservationListInput, input);
  return useQuery({
    queryKey: stockReservationKeys.list(params, warehouseId),
    queryFn: ({ signal }) => listReservations(input, signal),
    enabled: params !== null,
  });
}

// ── Mobile: the ledger and adjustments scroll (N2), one page after another ─────────────────────
// Same root as `movementKeys` / `adjustmentKeys`, so the web invalidations reach these lists too.
type ListFilters<T> = Omit<T, "page" | "size">;
const movementListKeys = createQueryKeys<ListFilters<MovementListParams>>(
  INVENTORY_QUERY_KEYS.movements,
);
const adjustmentListKeys = createQueryKeys<ListFilters<AdjustmentListParams>>(
  INVENTORY_QUERY_KEYS.adjustments,
);
export const useMovementList = createInfiniteListQuery(movementListKeys, listMovements);
export const useAdjustmentList = createInfiniteListQuery(adjustmentListKeys, listAdjustments);
