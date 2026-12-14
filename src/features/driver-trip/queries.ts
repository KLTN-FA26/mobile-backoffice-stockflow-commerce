import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createQueryKeys } from "@/lib/api/query-factory";

import { getDriverTrip, listDriverTrips } from "./api";
import { listShipmentCartons } from "./delivery-api";

import type { DriverTripScope } from "./types";

/** Root riêng của tài xế: không chung key với chuyến xe của kho (`fulfillment-loads`) — khác endpoint, khác hình dữ liệu. */
export const driverTripKeys = createQueryKeys<{ scope: DriverTripScope }>("driver-trips");

/** Danh sách chuyến của tôi theo nhóm (đang chạy / đã xong). BE trả cả danh sách, không phân trang. */
export function useDriverTrips(scope: DriverTripScope, options: { enabled: boolean }) {
  return useQuery({
    queryKey: driverTripKeys.list({ scope }),
    queryFn: ({ signal }) => listDriverTrips(scope, signal),
    enabled: options.enabled,
    ...QUERY_TIMES.list,
  });
}

/** Một chuyến của tôi (chi tiết + điểm giao + mốc). */
export function useDriverTrip(loadId: string, options: { enabled: boolean }) {
  return useQuery({
    queryKey: driverTripKeys.detail(loadId),
    queryFn: ({ signal }) => getDriverTrip(loadId, signal),
    enabled: options.enabled && loadId !== "",
    ...QUERY_TIMES.detail,
  });
}

/** Thùng của một điểm giao trên chuyến (P5) — nằm dưới key chi tiết chuyến, nên tải lại chuyến cũng tải lại thùng. */
export const shipmentCartonsKey = (loadId: string, shipmentId: string) =>
  [...driverTripKeys.detail(loadId), "cartons", shipmentId] as const;

export function useShipmentCartons(
  loadId: string,
  shipmentId: string,
  options: { enabled: boolean },
) {
  return useQuery({
    queryKey: shipmentCartonsKey(loadId, shipmentId),
    queryFn: ({ signal }) => listShipmentCartons(loadId, shipmentId, signal),
    enabled: options.enabled && loadId !== "" && shipmentId !== "",
    ...QUERY_TIMES.detail,
  });
}
