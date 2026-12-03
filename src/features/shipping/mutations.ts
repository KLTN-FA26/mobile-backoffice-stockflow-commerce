/**
 * Shipping — mutations chuyến xe + invalidation map (api-conventions §2.3), như web `mutations.ts` / `ftl-mutations.ts`:
 *
 * - Mọi thao tác trả chuyến mới nhất → ghi thẳng vào cache chi tiết (màn quét không nháy lại), chỉ invalidate danh sách
 *   (tiến độ) và lô giao (trạng thái / chuyến của lô đổi).
 * - Bàn giao: lô HANDED_OVER, đơn chuyển SHIPPED / PARTIALLY_FULFILLED (docs 09 BR-03) → invalidate lô giao và đơn.
 * - Lỗi trạng thái cũ (`isStaleLoadError`) → tải lại chuyến và lô ở MỌI mutation.
 */

import { useQueryClient } from "@tanstack/react-query";

import { TOAST_MESSAGES } from "@/constants";

import { createMutation } from "@/lib/api/query-factory";

import { toast } from "@/components/shared/Toast";

import { handoverLoad, recordDriver, scanPackage, startLoading } from "./api";
import { isStaleLoadError, shippingErrorMessage } from "./errors";
import { loadKeys, SHIPMENT_ROOT_KEY } from "./queries";
import { useRejectedScansStore } from "./rejected-scans-store";

import type {
  HandoverLoadInput,
  Load,
  RecordDriverInput,
  ScanPackageInput,
  StartLoadingInput,
} from "./types";

/** = `orderKeys.all` của features/order — khai báo lại để không import chéo feature. */
const ORDER_ROOT_KEY = ["orders"] as const;
const LOAD_LIST_KEY = [...loadKeys.all, "list"] as const;
const T = TOAST_MESSAGES.shipping;

/**
 * Quét trả chuyến KHÔNG kèm `handoverWarnings` (BE chỉ tính ở GET và "bắt đầu xếp"): ghi thẳng response sẽ làm mất danh
 * sách đơn chưa được phép đi, nút bàn giao mở ra rồi BE từ chối cả xe. Response không có thì giữ danh sách trong cache.
 */
function withKnownWarnings(load: Load, cached: Load | undefined): Load {
  if (load.handoverWarnings != null || !cached?.handoverWarnings) return load;
  return { ...load, handoverWarnings: cached.handoverWarnings };
}

/**
 * Bọc mutation trả `Load`: huỷ GET chi tiết đang chạy (về sau sẽ ghi đè bản cũ), ghi response vào cache (không bản cũ
 * hơn), tải lại khi gặp lỗi dữ liệu cũ.
 */
function withLoadCache<TInput extends { loadId: string }>(
  useBase: ReturnType<typeof createMutation<TInput, Load>>,
) {
  return function useWithLoadCache(options?: Parameters<typeof useBase>[0]) {
    const queryClient = useQueryClient();
    return useBase({
      ...options,
      onMutate: async (input, context) => {
        await queryClient.cancelQueries({ queryKey: loadKeys.detail(input.loadId) });
        return options?.onMutate?.(input, context);
      },
      onSuccess: async (load, ...rest) => {
        await queryClient.cancelQueries({ queryKey: loadKeys.detail(load.loadId) });
        queryClient.setQueryData<Load>(loadKeys.detail(load.loadId), (cached) =>
          cached && cached.version > load.version ? cached : withKnownWarnings(load, cached),
        );
        options?.onSuccess?.(load, ...rest);
      },
      onError: (...args) => {
        const [error, input] = args;
        if (isStaleLoadError(error)) {
          void queryClient.invalidateQueries({ queryKey: loadKeys.all });
          void queryClient.invalidateQueries({ queryKey: SHIPMENT_ROOT_KEY });
        } else {
          // GET đã bị huỷ ở onMutate nên thay đổi từ máy khác (nếu có) chưa về
          void queryClient.invalidateQueries({ queryKey: loadKeys.detail(input.loadId) });
        }
        options?.onError?.(...args);
      },
    });
  };
}

const toastError = (error: unknown) => toast.error(shippingErrorMessage(error));

/** Lỗi quét hiện inline ở ô quét, không toast. */
export const useScanPackage = withLoadCache(
  createMutation<ScanPackageInput, Load>(scanPackage, {
    invalidate: [LOAD_LIST_KEY],
    showErrorToast: false,
  }),
);

/** Xác nhận đơn giản (không có ô nhập) → lỗi hiện bằng toast. */
export const useStartLoading = withLoadCache(
  createMutation<StartLoadingInput, Load>(startLoading, {
    invalidate: [LOAD_LIST_KEY],
    successMessage: T.loadingStarted,
    showErrorToast: false,
    onError: toastError,
  }),
);

/** Màn bàn giao hiện lỗi inline; lỗi dữ liệu cũ thì toast (màn có thể tải lại ngay). */
export const useHandoverLoad = withLoadCache(
  createMutation<HandoverLoadInput, Load>(handoverLoad, {
    invalidate: [loadKeys.all, SHIPMENT_ROOT_KEY, ORDER_ROOT_KEY],
    successMessage: T.handedOver,
    showErrorToast: false,
    onError: (error) => {
      if (isStaleLoadError(error)) toastError(error);
    },
    // Đã bàn giao → danh sách mã quét không thành công của chuyến hết ý nghĩa
    onSuccess: (load) => useRejectedScansStore.getState().clear(load.loadId),
  }),
);

/**
 * Nhập tài xế lúc ký bàn giao (WF4-DRIVER): lỗi hiện inline trong màn bàn giao; lỗi dữ liệu cũ thì toast. Không toast thành
 * công — bước kế tiếp là ký.
 */
export const useRecordDriver = withLoadCache(
  createMutation<RecordDriverInput, Load>(recordDriver, {
    invalidate: [LOAD_LIST_KEY],
    showErrorToast: false,
    onError: (error) => {
      if (isStaleLoadError(error)) toastError(error);
    },
  }),
);
