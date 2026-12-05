/**
 * Print instead of scan (owner decisions XUAT3-KT / XUAT3-BG / XUAT4-TICK, 04/12/2026): nobody scans a carton to check it or a
 * parcel to load it. The set of labels (carton check) and the pack of documents (handover) are printed on the WEB; the phone
 * only tries a scan ("Thử quét", writes nothing), says "Đã kiểm thùng", and ticks the pack. MOB-LINK: no button or link to
 * the web, no printing, no download — a short line says what to do there.
 * Mobile-only strings (web words for the same screens are not merged yet; SPEC §6.1–6.3). Short, no explanations.
 */
export const CARTON_PRINT_LABELS = {
  /** "Thử quét": one result line under the field, camera included. Nothing is written. */
  tryScan: {
    title: "Thử quét",
    label: "Quét hoặc nhập mã",
    placeholder: "LPN hoặc mã nhãn",
    /** On a vehicle (BE-2, NC-2): the waybill number is read here too. */
    placeholderLoad: "LPN, mã nhãn hoặc mã vận đơn",
    hint: "Chỉ xem mã là gì, không ghi gì.",
    required: "Nhập hoặc quét mã",
    tooLong: "Mã tối đa 64 ký tự",
    /** A send that never reached the BE: scanning again is enough (nothing is written, nothing to repeat). */
    notSent: "Chưa gửi được. Quét lại.",
    unknown: "Không nhận ra mã",
    notInSession: "Không thuộc phiên này",
    notInLoad: "Không thuộc chuyến này",
    removed: "Thùng đã loại",
    inSession: "phiên này",
    inLoad: "xe này",
    lpn: "LPN",
    labelPlain: "Nhãn",
    labelLatest: "mới nhất",
    carton: (packageNo: number) => `thùng C${packageNo}`,
    order: (orderNumber: string) => `đơn ${orderNumber}`,
    labelVersioned: (packageNo: number, version: number) => `Nhãn C${packageNo}-V${version}`,
    labelOld: (scanned: number) => `Nhãn cũ v${scanned}`,
    labelOldLatest: (latest: number) => `mới nhất v${latest}`,
    /** A carton of another vehicle of the plan, said on the load. */
    otherLoad: (loadCode: string) => `Kiện xe khác (${loadCode})`,
    /** An LPN scanned on the load: the load takes label codes. */
    lpnOnLoad: "Đây là LPN",
    /** A waybill number (NC-2: the system's own layout, check digit right) typed or scanned on the load; BE `loadCode` = the load holding it. */
    waybill: "Mã vận đơn",
    waybillOfThisLoad: "Mã vận đơn · xe này",
    waybillOfLoad: (loadCode: string) => `Mã vận đơn · chuyến ${loadCode}`,
    waybillNoLoad: "Mã vận đơn · không thuộc chuyến nào",
  },
  /** The carton's state (SPEC 04/12 §6.1). */
  phase: {
    toCheck: "Chưa kiểm",
    checked: "Đã kiểm",
    needsReprint: "Cần in lại nhãn",
    removed: "Đã loại",
  },
  /** "Đã kiểm thùng" (SPEC 04/12 §6.1: replaces "Hoàn tất kiểm thùng"; the web words are not merged yet). */
  complete: {
    action: "Đã kiểm thùng",
    title: "Đã kiểm thùng",
    description:
      "Các thùng chưa vào lô giao sẽ gom thành một lô giao Sẵn sàng giao để bàn giao; mã lô giao hiện ngay sau khi xong.",
    nothingDescription: "Cần ít nhất một thùng chưa loại.",
    /** Units in the cartons against what the delivery wants — not BE `labeledUnits`, which is 0 before this step. */
    missingLine: (sku: string, units: number, wanted: number) => `${sku}: ${units}/${wanted} cái`,
    modeFullHint: "Đủ số cái của đợt giao.",
    modePartialHint:
      "Giao trước các thùng đang có; phần còn lại kiểm tiếp khi thùng được lấy bổ sung. Cần Sale cho phép giao một phần.",
    submitFull: "Đã kiểm thùng",
  },
  /** Under "Đã kiểm thùng" while it is locked. */
  blocked: {
    nothing: "Chưa có thùng nào để giao",
    notPrinted: "In bộ mẫu in trên web trước",
    /** The set is out of date (a carton came, went, or a label was reprinted after it): made again on the web (BE `PACK_PRINT_SET_STALE`). */
    stale: "Mẫu in đã cũ. Tạo lại mẫu in trên web",
    reprint: (count: number) => `Còn ${count} thùng cần in lại nhãn`,
    /** Cartons that came after the set and have no label yet (BE `LABEL_NOT_PRINTED`); SPEC names no line for it. */
    noLabel: (count: number) => `Còn ${count} thùng chưa có nhãn`,
  },
  /** Row of the summary once the set was printed on the web. */
  printSetTitle: "Bộ mẫu in",
  printedLine: (time: string, name: string | null | undefined) =>
    name ? `Đã in ${time} · ${name}` : `Đã in ${time}`,
  /** Same sentences as web `CARTON_CHECK_ERROR_MESSAGES`, with "on the web" where the web says "press Print". */
  errors: {
    PACK_PRINT_SET_NOT_PRINTED: "In bộ mẫu in trên web trước",
    PACK_PRINT_SET_STALE: "Mẫu in đã cũ. Tạo lại mẫu in trên web",
    LABEL_NOT_PRINTED: "Thùng chưa có nhãn. In nhãn trên web trước",
    LABEL_REPRINT_NEEDED: "Còn thùng cần in lại nhãn",
  },
  /** A "Bắt đầu kiểm thùng" send that never arrived: press again. */
  startNotSent: "Chưa gửi được. Bấm Bắt đầu lại.",
  progress: (done: number, total: number) => `${done}/${total} thùng đã kiểm`,
  labelBarcode: (code: string) => `Nhãn: ${code}`,
} as const;

/** BE `ScanPreviews.MAX_CODE_LENGTH`. */
export const CARTON_PRINT_LIMITS = { scanCodeMax: 64 } as const;

/**
 * Handover without scanning (XUAT3-BG, XUAT4-TICK, SPEC §6.2–6.3): the pack of documents is printed on the web; here the
 * warehouse ticks each document of that print and confirms. Mobile never prints, never links to the web.
 */
export const HANDOVER_PACK_LABELS = {
  title: "Xác nhận bàn giao",
  /** Heading of the list of documents to tick. */
  documents: "Chứng từ đã in",
  printedLine: (time: string, name: string | null | undefined) =>
    name ? `Đã in ${time} · ${name}` : `Đã in ${time}`,
  /** No pack printed yet / the load changed after the print (SPEC §6.3): text only, no link. */
  notPrinted: "In bộ chứng từ trên web trước",
  outdated: "Chuyến đã đổi — in lại trên web",
  /** Names of the documents (web `UI_LABELS.shipping.handover.documents`, SPEC §6.2). */
  document: {
    ISSUE_VOUCHER: (refCode: string) => `Phiếu xuất kho ${refCode}`,
    MANIFEST: () => "Biên bản bàn giao",
    DELIVERY_NOTE: (refCode: string) => `Biên bản giao nhận ${refCode}`,
    LOADING_SHEET: () => "Sơ đồ xếp xe",
  },
  note: "Ghi chú",
  errors: { notConfirmed: "Chưa tick đủ chứng từ" },
  /** The pack cannot be printed yet: what the vehicle lacks (BE `missingForPack`), said right under the button. */
  missing: {
    DRIVER: "Thiếu tên tài xế",
    PLATE: "Thiếu biển số",
    WAYBILL: "Thiếu mã vận đơn",
    REPRINT: "Còn thùng cần in lại nhãn",
  },
  reprintCount: (count: number) => `Còn ${count} thùng cần in lại nhãn`,
  unticked: (count: number) => `Còn ${count} chứng từ chưa tick`,
} as const;
