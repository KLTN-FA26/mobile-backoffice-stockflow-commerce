/**
 * Shipping — API chuyến xe (BE `DispatchController`; mọi chuyến là một xe của kế hoạch xếp xe, chỉ giao nguyên chuyến —
 * docs 09 BR-08). Base `/api/v1` đã nằm trong axios client. Xem: `fulfillment-shipments:READ`; đặt xe, quét, bàn giao
 * `fulfillment-dispatch:UPDATE`. Đặt xe, tài xế, mốc hành trình ở `ftl-api.ts`; bộ chứng từ, biên bản PDF / Excel, Thử quét,
 * gỡ lô khỏi xe ở `handover-docs-api.ts`; mã vận đơn ở `waybill-api.ts`.
 *
 *   GET  /fulfillment/loads?warehouseId&status&carrierId&search&page&size   → PageResponse<LoadRow>
 *   GET  /fulfillment/loads/{id}            → Load (các lô, kiện, kiện nào đã lên xe, `version`)
 *   GET  /fulfillment/loads/{id}/scan-preview?code=: "Thử quét" (BE-2), chỉ đọc, không ghi gì
 *   POST /fulfillment/loads/{id}/handover {version, printId, confirmedDocuments[], note?}: XUAT4-TICK (BE-2)
 * Mobile không quét kiện lên xe, không bắt đầu xếp xe, không nhập tài xế (04/12/2026): các endpoint `scans`, `loading-start`,
 * `driver` còn ở BE nhưng app không gọi. Mobile không in bộ chứng từ (MOB-LINK).
 * Lỗi: 404 LOAD_NOT_FOUND; 409 LOAD_EMPTY, LOAD_WAYBILL_MISSING, LOAD_DRIVER_MISSING, LOAD_PLATE_MISSING,
 * LOAD_DOCUMENTS_NOT_PRINTED, LOAD_DOCUMENTS_OUTDATED, LOAD_DOCUMENTS_NOT_CONFIRMED, LABEL_REPRINT_NEEDED,
 * LOAD_HANDOVER_BLOCKED, OPTIMISTIC_LOCK, INVALID_LOAD_TRANSITION… (xem `errors.ts`).
 */

import { PAGE_SIZE } from "@/constants";

import { api } from "@/lib/api/client";

import { beLoadPageSchema, beLoadSchema } from "./load-schemas";
import { beLoadScanPreviewSchema } from "./pack-schemas";

import type {
  HandoverLoadInput,
  Load,
  LoadRow,
  LoadScanPreview,
  LoadScanPreviewInput,
} from "./types";
import type { LoadStatus } from "@/constants";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";

export const LOADS_PATH = "/fulfillment/loads";

export const loadPath = (id: string) => `${LOADS_PATH}/${encodeURIComponent(id)}`;

export interface ListLoadParams extends ListQueryParams {
  page?: number;
  size?: number;
  warehouseId?: string;
  /** BE nhận MỘT trạng thái. */
  status?: LoadStatus;
  carrierId?: string;
  /** So khớp mã chuyến / biển số xe / mã kế hoạch xếp xe. */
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
      carrierId: params.carrierId || undefined,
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

/**
 * "Thử quét" của chuyến (BE-2): mã là LPN, nhãn (phiên bản nào, mới nhất không) hay lạ; kiện có thuộc chuyến này không, hay thuộc
 * xe khác của kế hoạch (`loadCode`). KHÔNG ghi gì (không khoá, không audit). Quyền `fulfillment-shipments:READ`.
 */
export async function getLoadScanPreview(
  { loadId, code }: LoadScanPreviewInput,
  signal?: AbortSignal,
): Promise<LoadScanPreview> {
  const { data } = await api.get<unknown>(`${loadPath(loadId)}/scan-preview`, {
    params: { code },
    signal,
  });
  return beLoadScanPreviewSchema.parse(data);
}

/**
 * Xác nhận bàn giao MỘT xe (BE-2, XUAT4-TICK; BR-15, BR-18): kho đã in bộ chứng từ và tick đủ → chuyến DISPATCHED; lô
 * HANDED_OVER ở xe cuối chở nó. Bàn giao là tất cả hoặc không: 409 LOAD_HANDOVER_BLOCKED kèm `details.orders` khi có đơn chưa được
 * phép đi; 409 LOAD_WAYBILL_MISSING / LOAD_DRIVER_MISSING / LOAD_PLATE_MISSING khi thiếu; 409 LOAD_DOCUMENTS_NOT_PRINTED /
 * LOAD_DOCUMENTS_OUTDATED / LOAD_DOCUMENTS_NOT_CONFIRMED. Gọi lại khi đã bàn giao → 200 trả nguyên chuyến.
 */
export async function handoverLoad({ loadId, version, values }: HandoverLoadInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/handover`, {
    version,
    printId: values.printId,
    confirmedDocuments: values.confirmedDocuments,
    note: values.note,
  });
  return beLoadSchema.parse(data);
}
