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
