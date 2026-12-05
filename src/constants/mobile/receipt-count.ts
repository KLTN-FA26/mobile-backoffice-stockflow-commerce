/** Kiểm đếm theo thùng trên mobile: chuỗi web đã bỏ (web gộp "số cái / thùng" vào `openAndPerCarton`). */
export const RECEIPT_COUNT_MOBILE_LABELS = {
  perCarton: (units: number) => `${units} cái / thùng`,
  // Nút ở thanh đáy phiếu nhận: nhãn ngắn (chủ dự án chốt 2026-12-06; web: "Kiểm đếm theo thùng")
  countButton: "Kiểm đếm",
} as const;
