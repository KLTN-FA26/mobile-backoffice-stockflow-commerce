/**
 * Lấy hàng quét liên tục (PICK-FAST-0303): một ô quét cho cả phiên — quét kệ một lần, rồi quét hết thùng của kệ đó
 * (docs 07 §4.2 bước 5). Chuỗi chỉ của mobile (web chưa có): ngắn, hiện ngay dưới ô quét và trên camera, không toast.
 */
export const PICK_SCAN_LABELS = {
  title: "Quét kệ, rồi quét từng thùng",
  field: {
    label: "Quét kệ hoặc thùng",
    placeholder: "Quét hoặc nhập mã kệ / mã thùng (LPN)",
    hint: "Quét kệ trước, rồi quét hết thùng của kệ đó.",
  },
  currentBin: "Kệ đang đứng",
  noBin: "Chưa quét kệ",
  binLeft: (count: number) => `Còn ${count} thùng ở kệ này`,
  next: (locationCode: string) => `Tiếp theo: kệ ${locationCode}`,
  binOk: (locationCode: string, left: number) => `Kệ ${locationCode} · còn ${left} thùng`,
  picked: (lpn: string, left: number) => `Đã lấy thùng ${lpn} · còn ${left} thùng`,
  binFinished: (locationCode: string) => `Kệ ${locationCode} đã đủ thùng`,
  backToScan: "Quay lại quét liên tục",
  /** Từ chối tại chỗ, không gửi BE. */
  needBin: "Quét kệ trước",
  wrongBin: (locationCode: string) =>
    `Thùng này ở kệ ${locationCode} — quét kệ ${locationCode} trước`,
  alreadyPicked: "Thùng này đã lấy rồi",
  binDone: (locationCode: string) => `Kệ ${locationCode} đã lấy xong`,
  unknown: "Mã không thuộc nhiệm vụ này",
  /** Hết đường gửi (mất mạng): không có nút Xác nhận, người dùng quét lại thùng. */
  notSent: "Chưa gửi được. Quét lại thùng này.",
} as const;
