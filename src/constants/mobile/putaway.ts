/**
 * Cất hàng trên mobile: chuỗi web đã bỏ khỏi `constants/labels-putaway.ts` (web đổi sang in phiếu cất hàng và trang hồ sơ)
 * nhưng màn mobile vẫn dùng — quét LPN mở thẳng thùng, tiêu đề màn cất thùng, gợi ý ô quét xếp xe. Nguyên văn web cũ.
 */
export const PUTAWAY_MOBILE_LABELS = {
  detailTitle: (lpn: string) => `Cất thùng ${lpn}`,
  scanLabel: "Quét LPN để mở thùng",
  scanPlaceholder: "Quét hoặc nhập LPN của thùng",
  scanHint: "Quét mã trên nhãn thùng — mở thẳng màn cất thùng đó.",
  scanOpened: (lpn: string) => `Mở thùng ${lpn}`,
  scanNotFound: (lpn: string) => `Không có thùng ${lpn} trong danh sách đang xem.`,
} as const;

export const PUTAWAY_TRIP_MOBILE_LABELS = {
  // Chủ dự án chốt 2026-12-06: nút đổi chỗ cất của một thùng gọi là "bin" trên mobile (web: "Đổi ô kệ").
  reassignShort: "Đổi bin",
  reassign: (lpn: string) => `Đổi bin cho ${lpn}`,
  loadHint:
    "Enter để xếp thùng lên xe. Chỉ thùng chờ cất cùng kho; quét lại thùng đã có trên xe không đổi gì.",
} as const;
