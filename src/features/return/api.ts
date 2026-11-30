/**
 * Yêu cầu trả hàng — API layer (BE `ReturnRequestController`). Parse tại biên.
 *
 * Mobile (adapted): chỉ đọc danh sách / một yêu cầu — nguồn RMA khi lập phiếu nhập hàng hoàn. Duyệt, bằng chứng, giữ hộ,
 * hoàn tiền là việc của web. Tham số dạng object (React Native không có `URLSearchParams.set`); `status` lặp tham số qua
 * `REPEAT_ARRAY_PARAMS` như web.
 */

import { api } from "@/lib/api/client";

import { returnPageDtoSchema, returnRequestDtoSchema } from "./schemas";

import type { ReturnRequest, ReturnRow } from "./types";
import type { ReturnApiStatus } from "@/constants/returns";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";

const RETURNS = "/returns";
const seg = encodeURIComponent;
/** axios: `status=A&status=B` (BE reads a repeated parameter), not `status[]=…`. */
export const REPEAT_ARRAY_PARAMS = { indexes: null } as const;

export interface ListReturnParams extends ListQueryParams {
  /** BE nhận nhiều `status` (lặp tham số). */
  statuses?: readonly ReturnApiStatus[];
  customerId?: string;
  orderId?: string;
  /** Số RMA hoặc mã đơn. */
  search?: string;
  /** true = đã hoàn tiền, cần hoá đơn điều chỉnh giảm (docs 21 §4.4). */
  vatAdjustment?: boolean;
}

export async function listReturns(
  params: ListReturnParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ReturnRow>> {
  const { data } = await api.get<unknown>(RETURNS, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? 15,
      status: params.statuses?.length ? [...params.statuses] : undefined,
      customerId: params.customerId || undefined,
      orderId: params.orderId || undefined,
      search: params.search?.trim() || undefined,
      vatAdjustment: params.vatAdjustment,
      sort: params.sort || undefined,
    },
    paramsSerializer: REPEAT_ARRAY_PARAMS,
    signal,
  });
  return returnPageDtoSchema.parse(data);
}

export async function getReturn(id: string, signal?: AbortSignal): Promise<ReturnRequest> {
  const { data } = await api.get<unknown>(`${RETURNS}/${seg(id)}`, { signal });
  return returnRequestDtoSchema.parse(data);
}
