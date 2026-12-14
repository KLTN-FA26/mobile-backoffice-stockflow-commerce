/**
 * Chuyến của tài xế — ba mốc hành trình + bản đồ invalidate (api-conventions "Query key factory & invalidation").
 *
 * - Mọi mốc trả chi tiết chuyến mới nhất → ghi thẳng vào cache chi tiết, rồi tải lại cả `driverTripKeys.all` (danh sách đổi
 *   nhóm khi chuyến về kho; P4: "tải lại sau mỗi thao tác").
 * - Lỗi (kể cả `OPTIMISTIC_LOCK`, `TRACKING_MILESTONE_ALREADY_RECORDED`) → tải lại chuyến: dữ liệu trên máy đã cũ. Mốc đã ghi thì
 *   không báo lỗi (app coi như đã ghi); lỗi khác báo bằng toast tiếng Việt (`driverTripErrorMessage`).
 */

import { useQueryClient } from "@tanstack/react-query";

import { DELIVERY_LABELS } from "@/constants/mobile/driver-delivery";
import { DRIVER_TRIP_LABELS } from "@/constants/mobile/driver-trip";

import { createMutation } from "@/lib/api/query-factory";

import { toast } from "@/components/shared/Toast";

import { arriveAtDriverStop, departDriverTrip, returnDriverTrip } from "./api";
import { submitDelivery, submitIncident } from "./delivery-api";
import { deliveryErrorMessage } from "./delivery-errors";
import { driverTripErrorMessage } from "./errors";
import { driverTripKeys } from "./queries";

import type { DriverTripDetail } from "./types";

const T = DRIVER_TRIP_LABELS.toast;

/**
 * Bọc mutation trả `DriverTripDetail`: ghi response vào cache (không lùi về bản cũ hơn), lỗi thì tải lại + báo bằng toast
 * (`messageOf` trả `undefined` = không báo).
 */
function withTripCache<TInput extends { loadId: string }>(
  useBase: ReturnType<typeof createMutation<TInput, DriverTripDetail>>,
  messageOf: (error: unknown) => string | undefined = driverTripErrorMessage,
) {
  return function useWithTripCache(options?: Parameters<typeof useBase>[0]) {
    const queryClient = useQueryClient();
    return useBase({
      ...options,
      onSuccess: (trip, ...rest) => {
        queryClient.setQueryData<DriverTripDetail>(driverTripKeys.detail(trip.loadId), (cached) =>
          cached && cached.version > trip.version ? cached : trip,
        );
        options?.onSuccess?.(trip, ...rest);
      },
      onError: (...args) => {
        const [error] = args;
        void queryClient.invalidateQueries({ queryKey: driverTripKeys.all });
        const message = messageOf(error);
        if (message !== undefined) toast.error(message);
        options?.onError?.(...args);
      },
    });
  };
}

const quiet = { invalidate: [driverTripKeys.all], showErrorToast: false } as const;

export const useDepartDriverTrip = withTripCache(
  createMutation(departDriverTrip, { ...quiet, successMessage: T.departed }),
);

export const useArriveAtDriverStop = withTripCache(
  createMutation(arriveAtDriverStop, { ...quiet, successMessage: T.arrived }),
);

export const useReturnDriverTrip = withTripCache(
  createMutation(returnDriverTrip, { ...quiet, successMessage: T.returned }),
);

/**
 * P5: ghi kết quả một điểm giao (tải ảnh rồi POST một lần — BR-50) và sự cố rời (BR-53). Lỗi báo bằng toast tiếng Việt
 * (`deliveryErrorMessage`) và form giữ nguyên để tài xế gửi lại; không hàng đợi, không tự gửi lại (P5 q3).
 */
export const useRecordDelivery = withTripCache(
  createMutation(submitDelivery, { ...quiet, successMessage: DELIVERY_LABELS.toast.recorded }),
  deliveryErrorMessage,
);

export const useRecordIncident = withTripCache(
  createMutation(submitIncident, { ...quiet, successMessage: DELIVERY_LABELS.toast.incident }),
  deliveryErrorMessage,
);
