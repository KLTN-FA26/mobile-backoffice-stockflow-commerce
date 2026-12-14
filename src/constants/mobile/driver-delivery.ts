/**
 * Tài xế ghi kết quả giao từng điểm giao (P5 — docs 09 §4.3 bước 1–5, 9; BR-50, BR-52, BR-53). Chỉ của mobile, như
 * `driver-trip.ts`. Hợp đồng BE: `/api/v1/driver/trips/{loadId}` (P5-api-contract, phần "App tài xế"). Nhãn lý do lấy nguyên
 * văn bảng của docs 09 §4.3 bước 2 (lý do từ chối thùng) và bước 5 (lý do giao thất bại).
 */

/** Kết quả một điểm giao — một lần ghi mỗi shipment (BR-50, chốt 11/12/2026: không giao lại tại chỗ). */
export const DELIVERY_RESULTS = ["DELIVERED", "DELIVERED_WITH_EXCEPTIONS", "FAILED"] as const;

/** Lý do giao thất bại ghi mới (09 §4.3 bước 5). `LOST` / `DAMAGED` / `LATE` chỉ còn ở dữ liệu cũ. */
export const DELIVERY_FAILURE_REASONS = [
  "CUSTOMER_ABSENT",
  "REFUSED",
  "WRONG_ADDRESS",
  "VEHICLE_ISSUE",
  "OTHER",
] as const;

export const CARTON_OUTCOMES = ["RECEIVED", "REFUSED", "MISSING"] as const;

/** Tiêu chí từ chối thùng (BR-52) — không có `CUSTOMER_OTHER` (bỏ 11/12/2026, GT-15). */
export const CARTON_REFUSAL_REASONS = ["WET", "TORN", "CRUSHED", "WRONG_ITEM"] as const;

/** Từ chối vì hư (BR-53): thùng loại này, cùng thùng thiếu, bắt buộc nằm trong một sự cố vận chuyển. */
export const DAMAGE_REFUSAL_REASONS = ["WET", "TORN", "CRUSHED"] as const;

export const INCIDENT_TYPES = ["LOST", "DAMAGED", "OTHER"] as const;

export const UPLOAD_KINDS = ["POD", "FAILURE_EVIDENCE", "REFUSAL", "INCIDENT"] as const;

export const DELIVERY_LIMITS = {
  /** POD và ảnh bằng chứng thất bại: 1–5 file (BR-50). Ảnh thùng từ chối, ảnh sự cố: tối đa cùng số. */
  minFiles: 1,
  maxFiles: 5,
  reservationMax: 1000,
  noteMax: 500,
  causeMax: 1000,
  /** Nén ảnh chụp (0–1): đủ đọc biên bản, nhẹ khi tải lên bằng mạng điện thoại. */
  photoQuality: 0.6,
} as const;

/** Loại file chọn từ máy: POD là ảnh hoặc PDF (09 §4.3 bước 3); ảnh thùng, bằng chứng, sự cố là ảnh. */
export const DELIVERY_FILE_TYPES = {
  pod: ["image/*", "application/pdf"],
  photo: ["image/*"],
  pdf: "application/pdf",
  jpeg: "image/jpeg",
} as const;

const trip = (loadId: string) => `/driver/trips/${encodeURIComponent(loadId)}`;

export const DRIVER_DELIVERY_API = {
  uploads: (loadId: string) => `${trip(loadId)}/uploads`,
  cartons: (loadId: string, shipmentId: string) =>
    `${trip(loadId)}/shipments/${encodeURIComponent(shipmentId)}/cartons`,
  delivery: (loadId: string, shipmentId: string) =>
    `${trip(loadId)}/shipments/${encodeURIComponent(shipmentId)}/delivery`,
  incidents: (loadId: string) => `${trip(loadId)}/incidents`,
} as const;

export const DELIVERY_LABELS = {
  recordAction: "Ghi kết quả",
  recordTitle: "Ghi kết quả giao",
  incidentAction: "Ghi sự cố",
  incidentTitle: "Ghi sự cố vận chuyển",
  resultLabel: "Kết quả giao",
  result: {
    DELIVERED: "Giao đủ",
    DELIVERED_WITH_EXCEPTIONS: "Giao có ngoại lệ",
    FAILED: "Giao thất bại",
  },
  resultHint: {
    DELIVERED: "Khách nhận mọi thùng, đã ký biên bản giao nhận.",
    DELIVERED_WITH_EXCEPTIONS: "Có thùng bị từ chối hoặc thiếu; khách nhận phần còn lại.",
    FAILED: "Khách không nhận lô hàng, hoặc không giao được.",
  },
  /** Kết quả đã ghi, chỉ xem (BR-50: một lần mỗi shipment). */
  recorded: {
    DELIVERED: "Đã giao",
    DELIVERED_WITH_EXCEPTIONS: "Đã giao, có ngoại lệ",
    FAILED: "Giao thất bại",
  },
  recordedOn: (date: string) => `Ngày giao ${date}`,
  readOnly: "Điểm giao đã có kết quả — tài xế không ghi lại. Sai thì báo Quản lý kho sửa.",
  outcome: { RECEIVED: "Nhận", REFUSED: "Từ chối", MISSING: "Thiếu" },
  counts: (received: number, refused: number, missing: number) =>
    `Nhận ${received} · Từ chối ${refused} · Thiếu ${missing}`,
  refusalReason: {
    WET: "Ướt / ẩm",
    TORN: "Rách, thủng",
    CRUSHED: "Biến dạng làm hỏng ly",
    WRONG_ITEM: "Sai SKU / nhãn",
  },
  failureReason: {
    CUSTOMER_ABSENT: "Khách vắng / đóng cửa",
    REFUSED: "Khách từ chối nhận cả shipment",
    WRONG_ADDRESS: "Sai / không tìm được địa chỉ",
    VEHICLE_ISSUE: "Xe hỏng / sự cố, không tới được",
    OTHER: "Lý do khác",
  },
  incidentType: { LOST: "Mất", DAMAGED: "Hư", OTHER: "Khác" },
  pod: "Biên bản giao nhận đã ký (POD)",
  podHint: "1–5 ảnh hoặc PDF.",
  reservation: "Nội dung bảo lưu khách ghi",
  reservationHint: "Ví dụ: 2 thùng móp vỏ, đã nhận.",
  failureReasonLabel: "Lý do giao thất bại",
  evidence: "Ảnh bằng chứng",
  evidenceHint: "1–5 ảnh.",
  failureNote: "Ghi chú",
  failureNoteHint: "Bắt buộc khi chọn Lý do khác.",
  choose: "Chọn",
  cartonsTitle: "Từng thùng",
  cartonsHint: "Mặc định mọi thùng là Nhận. Chạm một thùng để ghi Từ chối hoặc Thiếu.",
  refusedCartonsTitle: "Thùng khách từ chối",
  refusedCartonsHint: "Khách từ chối cả lô: ghi lý do và chụp ảnh từng thùng.",
  carton: (label: string) => `Thùng ${label}`,
  cartonSheetTitle: (label: string) => `Thùng ${label}`,
  refusalReasonLabel: "Lý do từ chối",
  refusalPhotos: "Ảnh thùng bị từ chối",
  cartonNote: "Ghi chú thùng",
  incidentBlock: "Sự cố vận chuyển",
  incidentBlockHint: "Bắt buộc: có thùng thiếu hoặc bị từ chối vì hư (ướt, rách, biến dạng).",
  incidentTypeLabel: "Loại sự cố",
  incidentCause: "Nguyên nhân",
  incidentPhotos: "Ảnh sự cố",
  incidentCartons: "Các thùng trong sự cố",
  incidentStop: "Điểm giao",
  incidentPickCartons: "Chọn thùng",
  incidentCartonsCount: (count: number) => `${count} thùng`,
  noCartons: "Điểm giao chưa có thùng nào.",
  submit: "Gửi kết quả",
  submitIncident: "Gửi sự cố",
  sending: "Đang tải ảnh và gửi…",
  notes: {
    noUpdate: "Tài khoản chưa được ghi kết quả giao.",
    notArrived: "Bấm Đã tới nơi ở điểm giao này trước khi ghi kết quả.",
    notOpen: "Điểm giao chưa ghi kết quả được.",
    tripNotRunning: "Chuyến chưa chạy hoặc đã về kho.",
    stopNotFound: "Không tìm thấy điểm giao trong chuyến này.",
  },
  toast: { recorded: "Đã ghi kết quả giao", incident: "Đã ghi sự cố vận chuyển" },
} as const;

/** Lỗi của form (zod) — câu nói rõ phải làm gì. */
export const DELIVERY_VALIDATION = {
  resultRequired: "Chọn kết quả giao.",
  podCount: "Cần 1–5 ảnh hoặc PDF biên bản giao nhận đã ký.",
  evidenceCount: "Cần 1–5 ảnh bằng chứng.",
  photosMax: "Tối đa 5 ảnh.",
  reservationMax: "Nội dung bảo lưu tối đa 1000 ký tự.",
  reasonRequired: "Chọn lý do giao thất bại.",
  noteRequired: "Ghi chú bắt buộc khi chọn Lý do khác.",
  noteMax: "Ghi chú tối đa 500 ký tự.",
  cartonsIncomplete: "Danh sách thùng chưa đủ — tải lại điểm giao.",
  exceptionShape:
    "Giao có ngoại lệ cần ít nhất một thùng Nhận và một thùng Từ chối hoặc Thiếu. Khách từ chối mọi thùng: chọn Giao thất bại, lý do khách từ chối.",
  allRefused: "Khách từ chối cả lô: mọi thùng phải là Từ chối.",
  refusalReason: "Chọn lý do từ chối.",
  refusalPhoto: "Chụp ít nhất 1 ảnh thùng bị từ chối.",
  incidentType: "Chọn loại sự cố.",
  incidentCause: "Ghi nguyên nhân sự cố.",
  causeMax: "Nguyên nhân tối đa 1000 ký tự.",
  incidentCoverage: "Sự cố phải gồm mọi thùng thiếu hoặc bị từ chối vì hư.",
  incidentStop: "Chọn điểm giao.",
  incidentCartons: "Chọn ít nhất một thùng.",
} as const;

/** Mã lỗi BE của lần ghi kết quả / sự cố → câu tiếng Việt (P5-api-contract, phần "Lỗi"). */
export const DELIVERY_ERROR_MESSAGES = {
  SHIPMENT_ALREADY_SETTLED: "Điểm giao này đã có kết quả giao. Đã tải lại chuyến.",
  SHIPMENT_NOT_ARRIVED: "Chưa ghi Đã tới nơi cho điểm giao này.",
  DELIVERY_CARTONS_INCOMPLETE: "Danh sách thùng đã thay đổi. Đã tải lại — kiểm tra rồi gửi lại.",
  DELIVERY_EXCEPTION_SHAPE:
    "Giao có ngoại lệ cần ít nhất một thùng nhận và một thùng từ chối hoặc thiếu.",
  DELIVERY_INCIDENT_REQUIRED: "Thùng thiếu hoặc bị từ chối vì hư cần có sự cố vận chuyển.",
  DELIVERY_FILES_INVALID: "Ảnh / file đính kèm không hợp lệ hoặc sai số lượng. Chụp lại rồi gửi.",
  DELIVERY_REASON_RETIRED: "Lý do này không còn dùng. Chọn lý do khác.",
  VALIDATION_FAILED: "Thông tin chưa hợp lệ. Kiểm tra lại rồi gửi.",
  OPTIMISTIC_LOCK: "Chuyến vừa thay đổi. Đã tải lại — kiểm tra rồi gửi lại.",
  LOAD_NOT_FOUND: "Không tìm thấy chuyến, hoặc chuyến không được phân cho bạn.",
  TRIP_NOT_DEPARTED: "Chuyến chưa rời kho — bấm Rời kho trước.",
  SHIPMENT_NOT_ON_TRIP: "Điểm giao này không thuộc chuyến của bạn.",
  FORBIDDEN: "Tài khoản không có quyền thao tác này.",
  NETWORK_ERROR: "Mất kết nối — kết quả chưa được ghi. Thử lại khi có mạng.",
  uploadFailed: "Không tải được ảnh lên. Kết quả chưa được ghi — thử lại.",
  generic: "Không ghi được. Thử lại.",
} as const;

/** Ô ảnh: chụp bằng camera hoặc chọn file trên máy (POD có thể là PDF). */
export const PHOTO_LABELS = {
  take: "Chụp ảnh",
  pick: "Chọn file",
  shutter: "Chụp",
  close: "Đóng camera",
  remove: (name: string) => `Bỏ ${name}`,
  count: (count: number, max: number) => `${count}/${max}`,
  cameraTitle: "Chụp ảnh",
  permissionTitle: "Cần quyền camera để chụp ảnh",
  allowCamera: "Cho phép dùng camera",
  permissionDenied: "Bạn đã tắt quyền camera. Mở Cài đặt để bật lại, hoặc chọn file có sẵn.",
  openSettings: "Mở Cài đặt",
  captureFailed: "Không chụp được ảnh. Thử lại.",
  photoName: (index: number) => `Ảnh ${index}`,
} as const;
