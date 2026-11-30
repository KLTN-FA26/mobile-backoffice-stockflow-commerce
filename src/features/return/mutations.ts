/**
 * Phiếu nhập hàng hoàn — mutations (mobile, adapted từ web `features/return/mutations.ts`, chỉ phần phiếu nhập).
 * Lỗi "dữ liệu đã đổi" (`RETURN_STALE_CODES`) tải lại phiếu trước khi màn nghe lỗi, như web.
 */
import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";

import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { RETURN_STALE_CODES } from "./errors";
import { returnKeys, returnReceiptKeys } from "./queries";
import {
  cancelReturnReceipt,
  confirmReturnReceipt,
  createReturnReceipt,
  removeReturnCarton,
  scanReturnCarton,
} from "./receipt-api";

const R = RETURN_RECEIPT_LABELS.success;

const RECEIPT_INVALIDATION = [
  returnReceiptKeys.all,
  returnKeys.all,
  QUERY_ROOTS.orders,
  QUERY_ROOTS.inventoryStock,
] as const;

function receiptMutation<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
  successMessage: string | undefined,
  invalidate: readonly (readonly string[])[],
) {
  return withStaleRefetch(
    createMutation<TInput, TResult>(fn, { invalidate, successMessage, showErrorToast: false }),
    invalidate,
    RETURN_STALE_CODES,
  );
}

export const useCreateReturnReceipt = receiptMutation(
  createReturnReceipt,
  R.created,
  RECEIPT_INVALIDATION,
);
/** Quét thùng: không toast (thao tác lặp trên máy quét) — màn hiện phản hồi ngay ở ô quét. */
export const useScanReturnCarton = receiptMutation(scanReturnCarton, undefined, [
  returnReceiptKeys.all,
]);
export const useRemoveReturnCarton = receiptMutation(removeReturnCarton, R.removed, [
  returnReceiptKeys.all,
]);
export const useConfirmReturnReceipt = receiptMutation(
  confirmReturnReceipt,
  R.confirmed,
  RECEIPT_INVALIDATION,
);
export const useCancelReturnReceipt = receiptMutation(
  cancelReturnReceipt,
  R.cancelled,
  RECEIPT_INVALIDATION,
);
