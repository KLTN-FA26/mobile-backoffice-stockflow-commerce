/**
 * Chuyến của tài xế — mã lỗi BE → câu tiếng Việt (P4-api-contract, phần "Lỗi"). Mọi lỗi của một mốc làm màn tải lại chuyến (dữ
 * liệu trên máy có thể đã cũ); `TRACKING_MILESTONE_ALREADY_RECORDED` nghĩa là mốc đã có (bấm hai lần, máy khác, Quản lý kho nhập
 * thay — GT-16) nên chỉ tải lại, không báo lỗi.
 */

import { DRIVER_TRIP_ERROR_MESSAGES as M } from "@/constants/mobile/driver-trip";

import { ApiError } from "@/lib/api/error";

type DriverTripErrorCode = Exclude<keyof typeof M, "generic">;

const isKnownCode = (code: string): code is DriverTripErrorCode => code !== "generic" && code in M;

/** Mốc đã ghi: app coi như đã ghi, chỉ tải lại (P4-api-contract). */
export function isMilestoneAlreadyRecorded(error: unknown): boolean {
  return error instanceof ApiError && error.code === "TRACKING_MILESTONE_ALREADY_RECORDED";
}

/** Câu báo lỗi của một mốc; `undefined` khi không cần báo (mốc đã ghi rồi). */
export function driverTripErrorMessage(error: unknown): string | undefined {
  if (isMilestoneAlreadyRecorded(error)) return undefined;
  if (!(error instanceof ApiError)) return M.generic;
  if (isKnownCode(error.code)) return M[error.code];
  return error.message || M.generic;
}

/**
 * `TRIP_SHIPMENTS_PENDING` kèm `details.shipmentCodes` — mã các shipment còn HANDED_OVER (BR-55). Dữ liệu mạng: chỉ nhận mảng
 * chuỗi, còn lại bỏ qua.
 */
export function pendingShipmentCodesOf(error: unknown): string[] {
  if (!(error instanceof ApiError) || error.code !== "TRIP_SHIPMENTS_PENDING") return [];
  const codes = error.details?.shipmentCodes;
  return Array.isArray(codes)
    ? codes.filter((code): code is string => typeof code === "string")
    : [];
}
