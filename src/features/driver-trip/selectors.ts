/** Chuyến của tài xế — hàm thuần cho màn (không side effect). */

import { DRIVER_TRIP_LABELS, DRIVER_TRIP_LINKS } from "@/constants/mobile/driver-trip";

import type { DriverStop, DriverTripDetail, DriverTripRow } from "./types";

type VehicleFields = Pick<DriverTripRow, "vehiclePlate" | "vehicleTypeName">;

/** "51C-123.45 · Xe tải 2,5 tấn" — phần nào vắng thì bỏ; không có gì → `undefined`. */
export function vehicleLine(trip: VehicleFields): string | undefined {
  const parts = [trip.vehiclePlate, trip.vehicleTypeName].filter(
    (part): part is string => typeof part === "string" && part.trim() !== "",
  );
  return parts.length === 0 ? undefined : parts.join(" · ");
}

/** "3 điểm giao · 42 thùng" ở thẻ chuyến. */
export function tripSizeLine(trip: Pick<DriverTripRow, "stopCount" | "packageCount">): string {
  return `${DRIVER_TRIP_LABELS.stops(trip.stopCount)} · ${DRIVER_TRIP_LABELS.cartons(trip.packageCount)}`;
}

/** Số điểm giao đã tới / tổng — tiến độ ở đầu chi tiết. */
export function arrivedCount(trip: Pick<DriverTripDetail, "stops">): number {
  return trip.stops.filter((stop) => stop.arrivedAt != null).length;
}

/** Link bản đồ của điểm giao; không có địa chỉ thì không có link. */
export function stopMapUrl(stop: Pick<DriverStop, "deliveryAddress">): string | undefined {
  const address = stop.deliveryAddress?.trim();
  return address ? DRIVER_TRIP_LINKS.map(address) : undefined;
}

/** Link gọi người nhận; số không có chữ số nào thì không có link. */
export function stopCallUrl(stop: Pick<DriverStop, "receiverPhone">): string | undefined {
  const phone = stop.receiverPhone?.trim();
  return phone && /\d/.test(phone) ? DRIVER_TRIP_LINKS.call(phone) : undefined;
}
