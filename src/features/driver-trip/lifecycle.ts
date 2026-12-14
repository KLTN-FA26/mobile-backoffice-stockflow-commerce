/**
 * Chuyến của tài xế — vòng đời + action-gating của ba nút (mobile-backoffice.md "Action-gating").
 *
 * Bảng chép từ docs 09 §5.2 "Chuyến bàn giao (Load)", phần tài xế thấy:
 *   Assigned   → Dispatched  (in bộ chứng từ + tick đủ + xác nhận bàn giao — Dispatch Staff / Quản lý kho, trên WEB)
 *   Dispatched → Completed   (tài xế bấm "Về kho" khi mọi shipment đã có kết quả — BR-55)
 *   Completed  — cuối
 * Mốc hành trình (docs 09 §4.5, BR-51): Rời kho (DEPARTED) → Đã tới nơi (ARRIVED, một lần mỗi điểm giao) → Về kho (RETURNED).
 * DEPARTED / ARRIVED không đổi trạng thái chuyến; RETURNED đưa chuyến → COMPLETED.
 *
 * BE tính sẵn `canDepart` / `canReturn` / `stops[].canArrive` theo luật mốc; app thêm điều kiện trạng thái + quyền. UI-only —
 * Backend phải re-check (BR-51, BR-55) ở mỗi POST.
 */

import { DELIVERY_LABELS } from "@/constants/mobile/driver-delivery";
import { DRIVER_TRIP_LABELS, DRIVER_TRIP_PERMISSIONS } from "@/constants/mobile/driver-trip";

import type { DriverStop, DriverTripDetail, DriverTripStatus } from "./types";
import type { PermissionCode } from "@/lib/auth";

const N = DRIVER_TRIP_LABELS.notes;
const R = DELIVERY_LABELS.notes;

type KnownStatus = Exclude<DriverTripStatus, "UNKNOWN">;

/** docs 09 §5.2: ASSIGNED → DISPATCHED (bàn giao, web); DISPATCHED → COMPLETED (Về kho, BR-55); COMPLETED cuối. */
export const DRIVER_TRIP_TRANSITIONS: Record<KnownStatus, readonly KnownStatus[]> = {
  ASSIGNED: ["DISPATCHED"],
  DISPATCHED: ["COMPLETED"],
  COMPLETED: [],
};

/** Người đang đăng nhập: mã quyền (`/identity/me/permissions`). */
export interface DriverActor {
  can: (code: PermissionCode) => boolean;
}

export type DriverTripActionCode = "depart" | "return";

export interface DriverTripAction {
  code: DriverTripActionCode;
  /** Có thì nút hiện nhưng khoá, câu này nằm ngay dưới nút (N7). */
  disabledReason?: string;
}

/** Thanh đáy: một nút chính, hoặc một câu thay cho nút (không để thanh trống). */
export type DriverTripGate =
  { action: DriverTripAction; note?: undefined } | { action?: undefined; note: string };

/** Nút "Về kho" có trong luồng (khoá hay không) — chuyến đang chạy và đã rời kho. */
function canEverReturn(trip: DriverTripDetail): boolean {
  return trip.status === "DISPATCHED" && trip.departedAt != null;
}

export function driverTripActions(trip: DriverTripDetail, actor: DriverActor): DriverTripGate {
  if (trip.status === "ASSIGNED") return { note: N.assigned };
  if (trip.status === "COMPLETED") return { note: N.completed };
  if (trip.status !== "DISPATCHED") return { note: N.nothingToDo };
  // Backend phải re-check (BR-51): chỉ tài xế được phân cho chuyến, quyền driver-trips:UPDATE
  if (!actor.can(DRIVER_TRIP_PERMISSIONS.update)) return { note: N.noUpdate };
  // BR-51: DEPARTED khi chuyến DISPATCHED và chưa có DEPARTED (BE `canDepart`)
  if (trip.canDepart) return { action: { code: "depart" } };
  if (canEverReturn(trip)) {
    // BR-55: "Về kho" chỉ khi không còn shipment HANDED_OVER (BE `canReturn`, lý do = `pendingShipmentCodes`)
    return trip.canReturn
      ? { action: { code: "return" } }
      : { action: { code: "return", disabledReason: N.returnBlocked(trip.pendingShipmentCodes) } };
  }
  return { note: N.nothingToDo };
}

/**
 * "Đã tới nơi" của một điểm giao (BR-51: sau DEPARTED, shipment còn HANDED_OVER, một lần — không giao lại tại chỗ). Chỉ hiện khi
 * bấm được: điểm đã tới hoặc đã có kết quả thì không có nút.
 */
export function canArriveAtStop(
  trip: DriverTripDetail,
  stop: DriverStop,
  actor: DriverActor,
): boolean {
  // Backend phải re-check (BR-51)
  return (
    trip.status === "DISPATCHED" &&
    actor.can(DRIVER_TRIP_PERMISSIONS.update) &&
    stop.canArrive &&
    stop.arrivedAt == null
  );
}

/**
 * P5 — ghi kết quả một điểm giao (docs 09 §4.3 bước 1, BR-50): sau "Đã tới nơi", shipment còn HANDED_OVER (BE `canRecord`), một lần
 * mỗi shipment. Đã có kết quả → chỉ xem (không giao lại tại chỗ, chốt 11/12/2026). Thứ tự xét: kết quả đã có thắng mọi thứ khác.
 */
export type StopRecordGate =
  | { mode: "record" }
  | { mode: "result" }
  | { mode: "note"; note: string };

export function stopRecordGate(
  trip: DriverTripDetail,
  stop: DriverStop,
  actor: DriverActor,
): StopRecordGate {
  if (stop.result != null) return { mode: "result" };
  // Backend phải re-check (BR-50): chỉ tài xế của chuyến, quyền driver-trips:UPDATE
  if (!actor.can(DRIVER_TRIP_PERMISSIONS.update)) return { mode: "note", note: R.noUpdate };
  if (trip.status !== "DISPATCHED") return { mode: "note", note: R.tripNotRunning };
  // BR-51: ARRIVED của điểm giao này trước khi ghi kết quả (409 SHIPMENT_NOT_ARRIVED)
  if (stop.arrivedAt == null) return { mode: "note", note: R.notArrived };
  return stop.canRecord ? { mode: "record" } : { mode: "note", note: R.notOpen };
}

/** Nút "Ghi kết quả" trên thẻ điểm giao: chỉ hiện khi ghi được ngay. */
export function canRecordAtStop(
  trip: DriverTripDetail,
  stop: DriverStop,
  actor: DriverActor,
): boolean {
  return stopRecordGate(trip, stop, actor).mode === "record";
}

/**
 * "Ghi sự cố" rời trên đường (BR-53, 09 §4.3 bước 9): chuyến đang chạy, đã rời kho, có điểm giao. Backend phải re-check (BR-53).
 */
export function canRecordIncident(trip: DriverTripDetail, actor: DriverActor): boolean {
  return (
    trip.status === "DISPATCHED" &&
    trip.departedAt != null &&
    trip.stops.length > 0 &&
    actor.can(DRIVER_TRIP_PERMISSIONS.update)
  );
}
