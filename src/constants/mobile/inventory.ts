/**
 * Kho và kiểm kê trên mobile: chuỗi web đã bỏ khỏi `constants/inventory.ts` / `constants/cycle-count.ts` (web đổi sang
 * bảng có tick và danh sách SKU, 2026-12) nhưng màn mobile vẫn dùng — kiểm kê bằng quét, tra tồn theo đúng mã SKU.
 * Nguyên văn các chuỗi web cũ.
 */
export const CYCLE_COUNT_MOBILE_LABELS = {
  blindHint: "Số sổ sách và ghi chú của phiếu được ẩn với người đếm.",
  // Quét
  scanLocation: "Quét vị trí",
  scanLocationHint: "Quét mã vị trí của kệ đang đếm.",
  scanCarton: "Quét LPN thùng",
  scanCartonHint:
    "Quét từng thùng thấy tại vị trí. Thùng không có trên phiếu sẽ được thêm vào phiếu.",
  currentLocation: "Đang đếm tại",
  changeLocation: "Đổi vị trí",
  scanPresent: (lpn: string) => `Đã ghi nhận thùng ${lpn} có mặt.`,
  scanAdded: (lpn: string) => `Đã thêm thùng ${lpn} ngoài phiếu.`,
  scanLocationSet: (location: string) => `Đang đếm tại ${location}.`,
  scanWrongLocation: (lpn: string, planned: string) =>
    `Thùng ${lpn} thuộc vị trí ${planned} trên phiếu, không phải vị trí đang đếm. Báo quản lý kho xử lý lệch vị trí.`,
  markMissingFor: (lpn: string) => `Báo không thấy thùng ${lpn}`,
  submitBlocked: "Cần đếm hết mọi thùng trước khi nộp phiếu.",
} as const;

export const INVENTORY_MOBILE_LABELS = {
  lpnHelp: "Mỗi phiếu điều chỉnh đúng một thùng — không điều chỉnh một phần thùng.",
  // Tổng quan tồn kho (SCRUM-438): tra đúng một mã SKU — BE không tìm theo tên hay một phần mã.
  skuLookup: "Mã SKU",
  skuPlaceholder: "Nhập đúng mã SKU, ví dụ CUP-PP-500",
  skuPrompt: "Nhập mã SKU để xem tồn kho",
  skuPromptDescription: "Tra cứu theo đúng mã SKU; không tìm theo tên sản phẩm hay một phần mã.",
} as const;
