/**
 * Shipping — dựng thân yêu cầu ghi nhận đặt xe (BE `POST loads/{id}/booking`, docs 09 §4.2 bước 6). Đặt xe là khai báo
 * tay: kho đặt xe với hãng ngoài hệ thống rồi ghi hãng, biển số, tài xế, mã vận đơn (BE PR 569 bỏ nhánh API đặt xe). Pure —
 * không gọi mạng.
 */

import type { BookingRequestBody, BookingValues } from "./types";

/** Thân yêu cầu đặt xe: hãng + biển số / tài xế / SĐT / mã vận đơn nếu đã có. */
export function bookingRequestBody(values: BookingValues): BookingRequestBody {
  return {
    carrierId: values.carrierId,
    vehiclePlate: values.vehiclePlate,
    driverName: values.driverName,
    driverPhone: values.driverPhone,
    waybillNo: values.waybillNo,
  };
}
