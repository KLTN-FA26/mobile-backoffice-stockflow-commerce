/**
 * Mục 6 (SPEC-0212): kiểm thùng một bước — ô trên quét LPN, ô dưới quét mã nhãn vận chuyển — và quét mã nhãn ở xếp xe.
 * Chuỗi chỉ của mobile (web chưa có): câu báo lấy nguyên văn bảng SPEC §1.2, ngắn, hiện ngay dưới ô quét, không toast.
 * `{x}` / `{lpn}` chỉ hiện khi BE gửi kèm (`details`); thiếu thì dùng câu không có chỗ trống.
 */
export const CARTON_PAIR_LABELS = {
  title: "Quét từng thùng",
  /** Chữ trên UI của "mã vận đơn" trong lời chủ dự án (A3 · LC-TEN-0212). */
  labelCodeName: "Mã nhãn vận chuyển",
  lpn: {
    label: "Quét mã LPN",
    placeholder: "Quét hoặc nhập mã LPN rồi nhấn Enter",
    hint: "Quét mã LPN trên thùng trước.",
  },
  label: {
    label: "Quét mã nhãn vận chuyển",
    placeholder: "Quét hoặc nhập mã nhãn rồi nhấn Enter",
    hint: "Quét mã trên nhãn vừa dán lên thùng.",
    waiting: "Quét mã LPN ở ô trên trước.",
    /** Quét nhãn khi chưa có LPN: báo tại ô, không gửi (chủ dự án 02/12). */
    needLpn: "Hãy quét LPN trước",
  },
  rescanLpn: "Quét lại LPN",
  lpnOk: (lpn: string) => `Thùng ${lpn}. Quét tiếp mã nhãn vận chuyển.`,
  verified: (lpn: string) => `Đã kiểm thùng ${lpn}`,
  alreadyDone: "Thùng này đã kiểm xong",
  /** Đơn treo: ô trên quét được, ô dưới khoá, chưa in được nhãn (SPEC §1.4). */
  held: (reason: string) => `Đơn đang tạm giữ (${reason}). Chờ Sale gỡ rồi in nhãn`,
  /** Hết lần tự thử lại: nội dung ô không còn, người dùng quét lại. */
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
  /**
   * Hộp hoàn tất kiểm thùng. Web còn giữ câu cũ của luồng "dán nhãn" ở ba chỗ này (`UI_LABELS.cartonCheck.complete`
   * description / modeFullHint / modePartialHint); mobile dùng chữ "đã kiểm" như web đã đổi ở pendingDescription /
   * missingLine. Đề xuất web đổi theo rồi bỏ khối này.
   */
  complete: {
    description:
      "Các thùng đã kiểm chưa vào lô giao sẽ gom thành một lô giao Sẵn sàng giao để bàn giao; mã lô giao hiện ngay sau khi hoàn tất.",
    modeFullHint: "Mọi thùng đã kiểm hoặc đã loại, và đủ số cái của đợt giao.",
    modePartialHint:
      "Giao trước các thùng đã kiểm; phần còn lại kiểm tiếp khi thùng được lấy bổ sung. Cần Sale cho phép giao một phần.",
  },
  /** Câu báo theo mã lỗi BE (SPEC §1.2). */
  errors: {
    CARTON_NOT_IN_TASK: "Thùng này không thuộc đơn này. Đã báo Quản lý kho.",
    LABEL_SCANNED_AS_LPN: "Đây là mã nhãn — hãy quét mã LPN ở ô trên",
    LPN_SCANNED_AS_LABEL: "Đây là mã LPN. Ô dưới quét mã nhãn vận chuyển.",
    /** BE #573: nhãn gửi lên khi chưa quét LPN (cùng câu với ô dưới khi chưa có LPN). */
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
    /** Chủ dự án chốt 02/12: nhãn ô dưới phải là nhãn của ĐÚNG thùng vừa quét; nhãn thùng khác báo tại chỗ, không đổi chỗ. */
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
