/**
 * Mục 6 (SPEC-0212): kiểm thùng — MỘT ô quét cho cả phiên (chủ dự án 03/12; như lấy hàng): quét LPN của thùng, rồi quét liên tục
 * mã nhãn vận chuyển; mã nhãn luôn kiểm với LPN quét SAU CÙNG, quét LPN khác thì đổi thùng. Quét mã nhãn ở xếp xe.
 * Chuỗi chỉ của mobile (web chưa có): câu báo lấy nguyên văn bảng SPEC §1.2, ngắn, hiện ngay dưới ô quét và trên camera, không toast.
 * `{x}` / `{lpn}` chỉ hiện khi BE gửi kèm (`details`); thiếu thì dùng câu không có chỗ trống.
 */
export const CARTON_PAIR_LABELS = {
  title: "Quét từng thùng",
  /** Chữ trên UI của "mã vận đơn" trong lời chủ dự án (A3 · LC-TEN-0212). */
  labelCodeName: "Mã nhãn vận chuyển",
  field: {
    label: "Quét mã LPN hoặc mã nhãn",
    placeholder: "Quét hoặc nhập mã LPN / mã nhãn",
    hint: "Quét mã LPN trên thùng, rồi quét mã nhãn vận chuyển của thùng đó.",
    /** Thùng hiện tại đang chờ mã nhãn (chỗ hint dưới ô, khi chưa có kết quả quét). */
    current: (lpn: string) => `Thùng ${lpn} · quét nhãn`,
    next: "Quét LPN của thùng kế tiếp.",
  },
  /** Quét nhãn khi chưa có LPN: báo tại ô, không gửi (chủ dự án 02/12). */
  needLpn: "Hãy quét LPN trước",
  /** Mã không phải LPN hay nhãn của phiên: từ chối tại chỗ, không gửi BE. */
  unknown: "Mã không thuộc phiên kiểm này",
  rescanLpn: "Quét lại LPN",
  lpnOk: (lpn: string) => `Thùng ${lpn} · quét nhãn`,
  verified: (lpn: string) => `Đã kiểm thùng ${lpn}`,
  /** Quét lại là thành công (chủ dự án 03/12): xanh nhẹ, không phải lỗi. */
  alreadyDone: "Thùng này đã kiểm xong",
  lpnDone: (lpn: string) => `Thùng ${lpn} đã kiểm xong`,
  /** Đơn treo: quét được LPN, chưa quét nhãn / in được nhãn (SPEC §1.4). */
  held: (reason: string) => `Đơn đang tạm giữ (${reason}). Chờ Sale gỡ rồi in nhãn`,
  /** Hết lần tự thử lại: người dùng quét lại mã vừa rồi. */
  notSent: "Chưa gửi được. Quét lại mã này.",
  labelRequired: "Quét hoặc nhập mã nhãn vận chuyển",
  labelTooLong: "Mã nhãn tối đa 60 ký tự",
  /** Hết lần tự thử lại khi bắt đầu kiểm thùng: bấm lại nút. */
  startNotSent: "Chưa gửi được. Bấm Bắt đầu lại.",
  incomplete: (count: number) => `Còn ${count} thùng chưa kiểm xong.`,
  progress: (done: number, total: number) => `${done}/${total} thùng đã kiểm`,
  cartonStatus: {
    TO_CHECK: "Chưa kiểm",
    CHECKED: "Đã quét LPN — chờ quét nhãn",
    VERIFIED: "Đã kiểm",
    REPRINTED: "Đã in lại — quét lại nhãn",
    NEEDS_REPRINT: "Cần in lại nhãn",
  },
  labelBarcode: (code: string) => `Nhãn: ${code}`,
  /** Câu báo theo mã lỗi BE (SPEC §1.2). */
  errors: {
    CARTON_NOT_IN_TASK: "Thùng này không thuộc đơn này. Đã báo Quản lý kho.",
    LABEL_SCANNED_AS_LPN: "Đây là mã nhãn — hãy quét mã LPN của thùng",
    LPN_SCANNED_AS_LABEL: "Đây là mã LPN. Hãy quét mã nhãn vận chuyển.",
    /** BE #573: nhãn gửi lên khi chưa quét LPN (cùng câu với `needLpn`). */
    LPN_NOT_SCANNED_FIRST: "Hãy quét LPN trước",
    /** BE #573: đơn đã lên xe (`loadingStarted`) nên không huỷ / đổi địa chỉ được. */
    ORDER_ALREADY_LOADING: "Đơn đã lên xe, không huỷ hay đổi địa chỉ được",
    LABEL_NOT_IN_SESSION: "Nhãn này không thuộc đơn này.",
    LABEL_VOIDED: (scanned?: number, current?: number) =>
      scanned !== undefined && current !== undefined
        ? `Nhãn cũ (v${scanned}). Dùng nhãn mới v${current}, bóc nhãn cũ.`
        : "Nhãn cũ. Dùng nhãn mới nhất, bóc nhãn cũ.",
    LABEL_ALREADY_BOUND: (lpn?: string) =>
      lpn ? `Nhãn này đã dán cho thùng ${lpn}.` : "Nhãn này đã dán cho thùng khác.",
    /** Chủ dự án chốt 02/12: nhãn quét sau LPN phải là nhãn của ĐÚNG thùng vừa quét; nhãn thùng khác báo tại chỗ, không đổi chỗ. */
    LABEL_NOT_FOR_CARTON: "Nhãn của thùng khác",
    LABEL_CARTON_REMOVED: "Nhãn của thùng đã loại.",
    LABEL_NOT_PRINTED: "Thùng chưa có nhãn. In nhãn ở máy tính tại trạm kiểm thùng.",
    LOAD_SCAN_NEEDS_SHIPPING_LABEL: "Đây là mã LPN. Quét mã trên nhãn vận chuyển.",
    LABEL_REPRINT_NEEDED: "Thùng này cần in lại nhãn mới.",
    HANDOVER_LABEL_RESCAN_NEEDED: (count?: number, codes?: string) =>
      count !== undefined && codes
        ? `Còn ${count} thùng in lại nhãn chưa quét trên xe: ${codes}`
        : "Còn thùng in lại nhãn chưa quét trên xe.",
  },
  /** Xếp xe / ký bàn giao. */
  load: {
    scanLabel: "Quét mã nhãn vận chuyển",
    scanHint: "Quét mã trên nhãn vận chuyển của thùng. Mã LPN không nhận.",
    needsRescan: "Cần quét lại nhãn mới",
    needsReprint: "Cần in lại nhãn",
    labelOf: (code: string) => `Nhãn ${code}`,
  },
} as const;

/** BE `CartonLabelScanRequest.labelCode` ≤ 60 ký tự (SPEC-0212 §3). */
export const CARTON_PAIR_LIMITS = { labelCodeMax: 60 } as const;
