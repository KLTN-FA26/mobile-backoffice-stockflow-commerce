/**
 * Shipping — API chuyến xe (BE `DispatchController`; mọi chuyến là một xe của kế hoạch xếp xe, chỉ giao nguyên chuyến —
 * docs 09 BR-08). Base `/api/v1` đã nằm trong axios client. Xem: `fulfillment-shipments:READ`.
 *
 *   GET  /fulfillment/loads?warehouseId&status&search&page&size   → PageResponse<LoadRow>
 *   GET  /fulfillment/loads/{id}            → Load (các lô, kiện, `version`)
 * Mobile chỉ XEM chuyến (P4, chủ dự án chốt 11/12/2026 — câu impl-giao-p2-mobile-cu): phân xe, in bộ chứng từ, "Thử quét",
 * xác nhận bàn giao đều làm trên web; tài xế ghi mốc hành trình ở khu "Chuyến của tôi" (`features/driver-trip`).
 * Lỗi: 404 LOAD_NOT_FOUND… (xem `errors.ts`).
 */

import { PAGE_SIZE } from "@/constants";

import { api } from "@/lib/api/client";

import { beLoadPageSchema, beLoadSchema } from "./load-schemas";

import type { LoadListStatus } from "./load-schemas";
import type { Load, LoadRow } from "./types";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";

export const LOADS_PATH = "/fulfillment/loads";

export const loadPath = (id: string) => `${LOADS_PATH}/${encodeURIComponent(id)}`;

export interface ListLoadParams extends ListQueryParams {
  page?: number;
  size?: number;
  warehouseId?: string;
  /** BE nhận MỘT trạng thái. */
  status?: LoadListStatus;
  /**
   * So khớp mã chuyến / biển số xe / mã kế hoạch xếp xe / mã đơn. Mã chuyến đúng dạng của hệ thống (BR-24) mà sai chữ số kiểm
   * tra → 400 `WAYBILL_CHECK_DIGIT_INVALID`.
   */
  search?: string;
}

export async function listLoads(
  params: ListLoadParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<LoadRow>> {
  const { data } = await api.get<unknown>(LOADS_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      warehouseId: params.warehouseId || undefined,
      status: params.status || undefined,
      search: params.search?.trim() || undefined,
    },
    signal,
  });
  return beLoadPageSchema.parse(data);
}

export async function getLoad(id: string, signal?: AbortSignal): Promise<Load> {
  const { data } = await api.get<unknown>(loadPath(id), { signal });
  return beLoadSchema.parse(data);
}
