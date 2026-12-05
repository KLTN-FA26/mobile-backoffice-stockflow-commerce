/**
 * Cất hàng quét liên tục (PUTAWAY-SMART-0412): một ô quét cho cả màn — mã LPN và mã ô kệ quét thứ tự nào cũng được, app tự
 * nhận ra mã nào là mã nào; mã thứ hai đủ cặp thì gửi. Chuỗi chỉ của mobile (web chưa có): ngắn, hiện dưới ô quét và trên camera.
 */
export const PUTAWAY_SCAN_LABELS = {
  field: {
    label: "Quét thùng (LPN) hoặc ô kệ",
    placeholder: "Quét hoặc nhập mã thùng / ô kệ",
  },
  /** Mã còn thiếu — hiện thay gợi ý dưới ô quét. */
  next: {
    lpn: "Tiếp theo: quét mã LPN trên thùng.",
    location: "Tiếp theo: quét ô kệ để cất.",
    send: "Đã đủ thùng và ô kệ — bấm Xác nhận cất hàng.",
  },
  gotLpn: (lpn: string) => `Đã nhận thùng ${lpn}`,
  gotBin: (code: string) => `Đã nhận ô kệ ${code}`,
  placed: (lpn: string, code: string) => `Đã cất thùng ${lpn} vào ${code}`,
  /** Hàng đã nhận trong tay (sau khi quét): chip nhỏ dưới ô quét. */
  held: { lpn: "Thùng", location: "Ô kệ" },
} as const;

/**
 * Chuyến cất hàng, quét theo kệ (chủ dự án chốt 2026-12-06): màn chuyến chỉ nhận mã ô kệ; quét kệ mở màn riêng của kệ đó
 * để quét từng LPN vào, quét kệ khác thì đổi sang kệ đó — luôn biết đang cất vào kệ nào.
 */
export const PUTAWAY_BIN_SCAN_LABELS = {
  binField: {
    label: "Quét ô kệ",
    placeholder: "Quét hoặc nhập mã ô kệ",
    hint: "Quét mã ô kệ để mở kệ đó, rồi quét từng thùng vào.",
  },
  binFirst: "Đây là mã thùng — quét mã ô kệ trước.",
  title: (code: string) => `Cất vào ${code}`,
  current: "Đang cất vào ô kệ",
  lpnField: {
    label: "Quét thùng (LPN)",
    placeholder: "Quét hoặc nhập LPN của thùng",
    hint: "Mỗi thùng quét là cất ngay vào kệ này. Quét mã ô kệ khác để đổi kệ.",
  },
  sameBin: (code: string) => `Đang cất vào ${code}`,
  cartonsHere: "Thùng được gán cho kệ này",
  noCartonsHere:
    "Chưa có thùng nào được gán cho kệ này — vẫn quét được thùng khác trên xe nếu kệ còn chỗ.",
  backToTrip: "Về chuyến",
} as const;
