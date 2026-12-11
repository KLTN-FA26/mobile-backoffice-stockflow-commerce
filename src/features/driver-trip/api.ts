/**
 * Chuyến của tài xế — BE `DriverTripController` `/api/v1/driver/trips` (P4-api-contract, phần "App tài xế"). Base `/api/v1` đã nằm
 * trong axios client. BE chỉ trả chuyến có `driver_user_id` = người gọi; chuyến khác ⇒ 404 `LOAD_NOT_FOUND`.
 *
 *   GET  /driver/trips?scope=current|done                        → DriverTripRow[]          driver-trips:READ
 *   GET  /driver/trips/{loadId}                                  → DriverTripDetail         driver-trips:READ
 *   POST /driver/trips/{loadId}/departed                {version} → DriverTripDetail         driver-trips:UPDATE
 *   POST /driver/trips/{loadId}/shipments/{id}/arrived  {version} → DriverTripDetail         driver-trips:UPDATE
 *   POST /driver/trips/{loadId}/returned                {version} → DriverTripDetail (COMPLETED)
 *
 * Mobile-only (web không có màn tài xế). Parse một lần tại đây; dữ liệu vào React Query đã là kiểu đã validate.
 */

import { DRIVER_TRIP_API } from "@/constants/mobile/driver-trip";

import { api } from "@/lib/api/client";

import { driverTripDetailSchema, driverTripListSchema } from "./schemas";

import type {
  DriverStopArrivalInput,
  DriverTripDetail,
  DriverTripMilestoneInput,
  DriverTripRow,
  DriverTripScope,
} from "./types";

export async function listDriverTrips(
  scope: DriverTripScope,
  signal?: AbortSignal,
): Promise<DriverTripRow[]> {
  const { data } = await api.get<unknown>(DRIVER_TRIP_API.list, { params: { scope }, signal });
  return driverTripListSchema.parse(data);
}

export async function getDriverTrip(
  loadId: string,
  signal?: AbortSignal,
): Promise<DriverTripDetail> {
  const { data } = await api.get<unknown>(DRIVER_TRIP_API.detail(loadId), { signal });
  return driverTripDetailSchema.parse(data);
}

/** "Rời kho" — mốc DEPARTED (BR-51): chuyến DISPATCHED, chưa có DEPARTED. */
export async function departDriverTrip({
  loadId,
  version,
}: DriverTripMilestoneInput): Promise<DriverTripDetail> {
  const { data } = await api.post<unknown>(DRIVER_TRIP_API.departed(loadId), { version });
  return driverTripDetailSchema.parse(data);
}

/** "Đã tới nơi" — mốc ARRIVED của một điểm giao, một lần mỗi shipment (BR-51; không giao lại tại chỗ). */
export async function arriveAtDriverStop({
  loadId,
  shipmentId,
  version,
}: DriverStopArrivalInput): Promise<DriverTripDetail> {
  const { data } = await api.post<unknown>(DRIVER_TRIP_API.arrived(loadId, shipmentId), {
    version,
  });
  return driverTripDetailSchema.parse(data);
}

/** "Về kho" — mốc RETURNED, chuyến → COMPLETED (BR-55: không còn shipment HANDED_OVER). */
export async function returnDriverTrip({
  loadId,
  version,
}: DriverTripMilestoneInput): Promise<DriverTripDetail> {
  const { data } = await api.post<unknown>(DRIVER_TRIP_API.returned(loadId), { version });
  return driverTripDetailSchema.parse(data);
}
