/**
 * Phiếu nhập hàng hoàn — queries (mobile, adapted từ web `features/return/queries.ts`, chỉ phần phiếu nhập).
 * Danh sách phiếu cuộn vô hạn; nguồn lập phiếu là yêu cầu trả hàng mở phiếu được và chuyến của bên vận chuyển đã hoàn về.
 */
import { useQuery } from "@tanstack/react-query";

import { RETURN_LIMITS, RETURN_RECEIPT_SOURCE_STATUSES } from "@/constants/returns";

import { createInfiniteListQuery } from "@/lib/api/infinite-query";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import { listReturns } from "./api";
import { getReturnReceipt, listReturnReceipts } from "./receipt-api";
import { listReturnedShipments } from "./return-source-api";

import type { ListReturnParams } from "./api";
import type { ListReturnReceiptParams } from "./receipt-api";
import type { ReturnReceipt, ReturnRow } from "./types";

export const returnKeys = createQueryKeys<ListReturnParams>("returns");
export const returnReceiptKeys = createQueryKeys<ListReturnReceiptParams>("return-receipts");

export const useReturnReceipts = createInfiniteListQuery(returnReceiptKeys, listReturnReceipts);

export const useReturnReceipt = createDetailQuery<ReturnReceipt>(
  returnReceiptKeys,
  getReturnReceipt,
);

const useReturns = createListQuery<ReturnRow, ListReturnParams>(returnKeys, listReturns);

/**
 * Yêu cầu có thể nhận phiếu nhập hàng hoàn — nguồn chọn khi lập phiếu (WF-05 Q-11, BE-13). Màn lọc bằng
 * `receiptOpenableRow` (cờ của BE, dự phòng theo trạng thái).
 */
export const useReceiptSourceReturns = (enabled = true) =>
  useReturns(
    { statuses: RETURN_RECEIPT_SOURCE_STATUSES, page: 0, size: RETURN_LIMITS.pageSizeMax },
    { enabled },
  );

/** Chuyến bên vận chuyển đã hoàn về — nguồn phiếu RTO. */
export const useReturnedShipments = (enabled = true) =>
  useQuery({
    queryKey: [...returnReceiptKeys.all, "returned-shipments"],
    queryFn: ({ signal }) => listReturnedShipments(RETURN_LIMITS.pageSizeMax, signal),
    enabled,
    ...QUERY_TIMES.list,
  });
