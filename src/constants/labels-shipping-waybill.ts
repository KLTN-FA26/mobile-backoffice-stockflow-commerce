/**
 * Nhãn của mã vận đơn theo chuyến (hệ thống tạo khi đặt xe, không nhập tay, không sửa), đặt xe hàng loạt từ file,
 * cảnh báo / chặn bàn giao (docs 09 §4.2 bước 6–8, §4.4, BR-18, BR-23–25; BE `LoadWaybillController`,
 * `WaybillImportController`, `DispatchController`; quyết định NC-2, 04/12/2026).
 */

import { SHIPPING_LIMITS } from "./numbers";

export const SHIPPING_WAYBILL_LABELS = {
  /* ── Thẻ mã vận đơn trên chuyến ─────────────────────────────────── */
  card: {
    title: "Mã vận đơn",
    number: "Mã vận đơn",
    missing: "Chưa có mã vận đơn — hệ thống tạo mã khi đặt xe, cần có trước khi ký bàn giao.",
    notBooked: "Đặt xe trước — hệ thống tạo mã vận đơn khi đặt xe.",
    importLink: "Đặt xe từ file",
  },
  /* ── Nhập hàng loạt từ file (BE WaybillImportController) ─────────── */
  import: {
    title: "Đặt xe từ file",
    description:
      "Đặt xe cho nhiều chuyến một lần theo file mẫu của hệ thống: mã chuyến, biển số, tài xế, điện thoại tài xế và giá đã thoả thuận. Hệ thống kiểm từng dòng trước; chỉ các dòng hợp lệ được áp dụng, mỗi chuyến được tạo mã vận đơn.",
    back: "Danh sách chuyến xe",
    template: "Tải file mẫu",
    templateFileName: "waybill-import-template.csv",
    templateFailed: "Không tải được file mẫu — thử lại sau.",
    warehouseLabel: "Kho đặt xe",
    warehousePlaceholder: "Chọn kho",
    warehouseRequired: "Chọn kho trước, rồi chọn file — chỉ các chuyến của kho này được nhập.",
    fileLabel: "Chọn file (CSV hoặc Excel .xlsx theo file mẫu)",
    fileHint: `File CSV hoặc Excel (.xlsx), tối đa ${SHIPPING_LIMITS.waybillImportMaxRows} dòng dữ liệu, dung lượng không quá 1 MB. Cột theo thứ tự: mã chuyến, biển số, tên tài xế, điện thoại tài xế, giá đã thoả thuận (chưa VAT); hệ thống đọc sheet đầu tiên, dòng đầu là tiêu đề.`,
    fileTooLarge: "File quá lớn (tối đa 1 MB).",
    fileWrongType: "Chỉ nhận file CSV hoặc Excel (.xlsx) theo file mẫu.",
    preview: "Xem trước",
    previewing: "Đang kiểm file…",
    previewTitle: "Kết quả kiểm file",
    summary: (total: number, ok: number, bad: number) => `${total} dòng: ${ok} hợp lệ, ${bad} lỗi`,
    line: "Dòng",
    loadCode: "Mã chuyến",
    waybillNo: "Mã vận đơn",
    plate: "Biển số",
    driver: "Tài xế",
    driverPhone: "Điện thoại tài xế",
    agreedPrice: "Giá đã thoả thuận (chưa VAT)",
    outcomeHeader: "Kết quả",
    overwriteHeader: "Ghi đè",
    overwriteConfirm: "Ghi đè",
    overwriteHint:
      "Chuyến đã đặt xe: tick “Ghi đè” ở các dòng bạn xác nhận thay thông tin đặt xe cũ (mã vận đơn giữ nguyên), dòng không tick sẽ không được áp dụng.",
    outcome: {
      NEW: "Đặt xe mới",
      OVERWRITE: "Sẽ ghi đè thông tin đặt xe",
      SAME: "Không đổi",
      ERROR: "Lỗi",
      UNKNOWN: "Không rõ",
    },
    problem: {
      MISSING_FIELDS: "Thiếu mã chuyến, biển số, tên tài xế, điện thoại tài xế hoặc giá.",
      INVALID_VEHICLE_DETAILS: "Biển số hoặc thông tin tài xế không hợp lệ.",
      INVALID_PRICE: "Giá không hợp lệ (số VND nguyên, chưa VAT).",
      LOAD_NOT_FOUND: "Không có chuyến nào mang mã này.",
      LOAD_OUT_OF_SCOPE: "Chuyến không thuộc kho đã chọn (hoặc kho bạn không phụ trách).",
      LOAD_REPEATED: "Mã chuyến này đã có ở dòng khác trong file.",
      LOAD_CANCELLED: "Chuyến đã huỷ.",
      LOAD_LEFT: "Chuyến đã rời kho — không đặt lại được.",
      LOAD_LOADING: "Chuyến đang xếp hàng — không đặt lại được.",
      PLAN_NOT_CONFIRMED: "Kế hoạch xếp xe chưa ở trạng thái Đã chốt.",
      OVERWRITE_NOT_CONFIRMED: "Chuyến đã đặt xe — chưa được xác nhận ghi đè.",
      // Chỉ còn ở lần nhập cũ (trước 04/12/2026, khi mã vận đơn còn nhập tay)
      INVALID_WAYBILL: "Lần nhập cũ: mã vận đơn không hợp lệ.",
      LOAD_NOT_BOOKED: "Lần nhập cũ: chuyến chưa đặt xe.",
      WAYBILL_FROM_CARRIER_API: "Lần nhập cũ: mã vận đơn do hệ thống đặt xe qua API tạo.",
      DUPLICATE_IN_FILE: "Lần nhập cũ: mã vận đơn đã có ở dòng khác trong file.",
      DUPLICATE_IN_CARRIER: "Lần nhập cũ: mã vận đơn đã dùng cho chuyến khác.",
      UNKNOWN: "Dòng không áp dụng được.",
    },
    apply: "Nhập các dòng hợp lệ",
    applying: "Đang nhập…",
    resultTitle: "Đã nhập file",
    resultSummary: (applied: number, rejected: number) =>
      `${applied} dòng đã áp dụng, ${rejected} dòng không áp dụng`,
    resultHint:
      "File đã được lưu làm file vận đơn của các chuyến được áp dụng. Dòng lỗi giữ lại ở bảng dưới kèm lý do — sửa file rồi nhập lại.",
    another: "Nhập file khác",
    noApplicable: "Không có dòng nào áp dụng được — sửa file rồi chọn lại.",
    noPermission: "Bạn chưa được cấp quyền đặt xe từ file.",
  },
  /* ── Cảnh báo khi bắt đầu xếp + chặn khi ký (09 §4.2 bước 7–8, BR-04, BR-18) ── */
  warnings: {
    title: "Có đơn trên xe chưa được phép đi",
    description:
      "Bàn giao sẽ bị từ chối cả xe cho tới khi từng đơn dưới đây được xử lý — hoặc gỡ lô của đơn đó khỏi xe.",
  },
  blocked: {
    title: "Cả xe bị từ chối bàn giao — có đơn chưa được phép đi",
    description:
      "Bàn giao là tất cả hoặc không. Xử lý từng đơn dưới đây rồi xác nhận lại, hoặc gỡ lô của đơn đó khỏi xe.",
    order: "Đơn",
    reason: "Lý do",
    unpaid: (amount: string) =>
      `Còn ${amount} đợt thanh toán trước khi giao chưa thu — Kế toán lập phiếu thu.`,
    unpaidBatch: (amount: string, seq: number) =>
      `Còn ${amount} đợt thanh toán trước khi giao chưa thu (đợt giao ${seq}) — Kế toán lập phiếu thu.`,
    onHold:
      "Đơn đang tạm giữ hoặc không ở trạng thái cho bàn giao — mở đơn xem lý do; Sale gỡ treo.",
    cancelled: "Đơn đã huỷ.",
    other: "Đơn không được phép bàn giao lúc này.",
    batch: "đợt giao",
    /** Đường dẫn tới màn xử lý lý do (chỉ hiện khi người dùng có quyền vào màn đó). */
    linkCollectPayment: "Mở màn thu tiền của đơn",
    linkMoveWindow: "Mở lịch giao để dời cửa sổ giao",
  },
  missingWaybill: {
    title: "Chuyến chưa có mã vận đơn",
    description: "Đặt xe để hệ thống tạo mã vận đơn trước khi hai bên ký bàn giao.",
  },
} as const;

export const SHIPPING_WAYBILL_TOAST_MESSAGES = {
  waybillImported: "Đã đặt xe từ file",
} as const;
