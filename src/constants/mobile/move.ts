/**
 * Di chuyển nội bộ trên mobile: giữ một vị trí đích cho cả lệnh (quét thùng, chọn một đích) — web đã đổi sang bảng lệnh
 * mỗi thùng một đích (2026-12) và bỏ bộ tìm thùng, nên chuỗi / hằng số của bộ tìm, gợi ý bin chung và báo "đã ở sẵn
 * vị trí đích" nằm ở đây. Nguyên văn các chuỗi web cũ.
 */
export const MOVE_MOBILE_LIMITS = {
  // Gõ tìm thùng: chờ người dùng ngừng gõ (ms)
  searchDebounceMs: 400,
  // Một trang thùng của bộ tìm (BE PageResponse cho tối đa 100)
  cartonsSize: 100,
} as const;

export const MOVE_MOBILE_QUERY_KEYS = {
  cartons: "move-cartons",
} as const;

export const MOVE_MOBILE_LABELS = {
  suggestionsHint:
    "Bin nhận được mọi thùng trong danh sách. Chỉ để tham khảo — vẫn quét hoặc chọn vị trí khác được.",
  suggestionsIdle: "Thêm thùng để xem bin gợi ý.",
  suggestionsNone: "Không bin nào nhận được tất cả các thùng này.",
  chooseOverflow: (code: string) => `Chọn khu ${code}`,
  finderTitle: "Tìm thùng",
  finderSearch: "SKU hoặc mã vị trí",
  finderHelp: "Nhập SKU để xem thùng của SKU nằm ở đâu, hoặc mã vị trí để xem vị trí đang chứa gì.",
  finderLoading: "Đang tải thùng…",
  finderEmpty: "Không có thùng đang trong kho khớp với từ khoá.",
  finderTruncated: "Chỉ hiện trang đầu — thu hẹp từ khoá để thấy hết.",
  finderUnavailable: "Không tải được danh sách thùng — bạn vẫn có thể quét LPN.",
  finderAdd: "Thêm",
  finderAdded: "Đã thêm",
  finderReserved: "Giữ chỗ",
  finderHeld: "Thùng đang giữ cho đơn — chỉ rời vị trí khi lấy hàng",
} as const;

export const MOVE_MOBILE_MESSAGES = {
  alreadyThere: (lpns: string) =>
    `Thùng ${lpns} đã ở sẵn vị trí đích — bỏ thùng hoặc chọn vị trí khác.`,
} as const;
