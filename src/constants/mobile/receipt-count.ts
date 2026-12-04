/** Kiểm đếm theo thùng trên mobile: chuỗi web đã bỏ (web gộp "số cái / thùng" vào `openAndPerCarton`). */
export const RECEIPT_COUNT_MOBILE_LABELS = {
  perCarton: (units: number) => `${units} cái / thùng`,
} as const;
