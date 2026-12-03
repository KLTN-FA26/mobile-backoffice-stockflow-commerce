/**
 * Lấy hàng quét liên tục (PICK-FAST-0303, PICK-LPN-0303): một ô quét cho cả phiên — chỉ quét LPN của thùng, thứ tự bất kỳ
 * (docs 07 §4.2 bước 5). Chuỗi chỉ của mobile (web chưa có): ngắn, hiện ngay dưới ô quét và trên camera, không toast.
 */
export const PICK_SCAN_LABELS = {
  title: "Quét từng thùng",
  field: {
    label: "Quét mã thùng (LPN)",
    placeholder: "Quét hoặc nhập mã thùng (LPN)",
    hint: "Quét mã LPN trên thùng, thứ tự nào cũng được.",
  },
  next: (locationCode: string) => `Tiếp theo: kệ ${locationCode}`,
  picked: (lpn: string, left: number) => `Đã lấy thùng ${lpn} · còn ${left} thùng`,
  /** Thùng cuối cùng của task. */
  pickedLast: (lpn: string) => `Đã lấy thùng ${lpn} · đã đủ thùng`,
  /** Từ chối tại chỗ, không gửi BE. */
  alreadyPicked: "Thùng này đã lấy rồi",
  unknown: "Mã không thuộc nhiệm vụ này",
  /** Hết đường gửi (mất mạng): không có nút Xác nhận, người dùng quét lại thùng. */
  notSent: "Chưa gửi được. Quét lại thùng này.",
} as const;

export const PICK_SCAN_LIMITS = {
  /**
   * A carton confirmed in this session is read again by a camera that still sees it, after the camera's own filter
   * (`dedupeWindowMs`): within this time the repeat is ignored silently, so the green "đã lấy" is not covered by a red one.
   */
  recentRepeatMs: 5000,
} as const;
