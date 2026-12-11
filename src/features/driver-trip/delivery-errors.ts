/**
 * Ghi kết quả giao / sự cố (P5) — lỗi → câu tiếng Việt (P5-api-contract, phần "Lỗi"). Lỗi tải ảnh lên kho lưu trữ có câu riêng.
 * Mọi lỗi làm màn tải lại chuyến (version, kết quả đã ghi ở máy khác — mutations).
 */

import { DELIVERY_ERROR_MESSAGES as M } from "@/constants/mobile/driver-delivery";

import { ApiError } from "@/lib/api/error";

import { PhotoUploadError } from "./delivery-upload";

type DeliveryErrorCode = Exclude<keyof typeof M, "generic" | "uploadFailed">;

const isKnownCode = (code: string): code is DeliveryErrorCode =>
  code !== "generic" && code !== "uploadFailed" && code in M;

export function deliveryErrorMessage(error: unknown): string {
  if (error instanceof PhotoUploadError) return M.uploadFailed;
  if (!(error instanceof ApiError)) return M.generic;
  if (isKnownCode(error.code)) return M[error.code];
  return error.message || M.generic;
}
