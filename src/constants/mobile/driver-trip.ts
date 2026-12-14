/**
 * Khu "Chuyến của tôi" của tài xế (docs 09 §2 actor Tài xế, §4.5 mốc hành trình; BR-51, BR-55). Chỉ của mobile:
 * web không có màn này (P4, chủ dự án chốt 11/12/2026 q1), nên không thuộc `port-manifest.json` (web-parity.md mục 6).
 * Hợp đồng BE: `/api/v1/driver/trips` (P4-api-contract, phần "App tài xế").
 */

/** Mã quyền — BE cấp chỉ cho role `DRIVER`; app gate theo mã, không theo tên vai trò. */
export const DRIVER_TRIP_PERMISSIONS = {
  viewPage: "driver-trips:VIEW_PAGE",
  read: "driver-trips:READ",
  update: "driver-trips:UPDATE",
} as const;

/** Trạng thái chuyến mà tài xế thấy (docs 09 §5.2): Đã phân xe → Đang chạy (bàn giao ở web) → Đã về kho. */
export const DRIVER_TRIP_STATUSES = ["ASSIGNED", "DISPATCHED", "COMPLETED"] as const;
export const DRIVER_TRIP_STATUS = {
  ASSIGNED: "ASSIGNED",
  DISPATCHED: "DISPATCHED",
  COMPLETED: "COMPLETED",
} as const;

/** Mốc hành trình (docs 09 §4.5): rời kho, tới nơi (một lần mỗi điểm giao), về kho. */
export const DRIVER_TRIP_MILESTONES = ["DEPARTED", "ARRIVED", "RETURNED"] as const;

/** `current` = ASSIGNED / DISPATCHED; `done` = COMPLETED trong 30 ngày, mới nhất trước. */
export const DRIVER_TRIP_SCOPES = ["current", "done"] as const;

export const DRIVER_TRIP_API = {
  list: "/driver/trips",
  detail: (loadId: string) => `/driver/trips/${encodeURIComponent(loadId)}`,
  departed: (loadId: string) => `/driver/trips/${encodeURIComponent(loadId)}/departed`,
  arrived: (loadId: string, shipmentId: string) =>
    `/driver/trips/${encodeURIComponent(loadId)}/shipments/${encodeURIComponent(shipmentId)}/arrived`,
  returned: (loadId: string) => `/driver/trips/${encodeURIComponent(loadId)}/returned`,
} as const;

/** Mở ứng dụng ngoài: bản đồ (tìm theo địa chỉ giao) và gọi điện cho người nhận. */
export const DRIVER_TRIP_LINKS = {
  map: (address: string) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
  call: (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`,
} as const;

export const DRIVER_TRIP_LABELS = {
  tab: "Chuyến của tôi",
  /** Not "Đang chạy" (the plan's word): that is the DISPATCHED status label, and the current group also holds assigned trips. */
  scope: { current: "Chưa xong", done: "Đã xong" },
  scopeLabel: "Nhóm chuyến",
  empty: {
    current: "Bạn chưa có chuyến nào",
    currentDescription: "Chuyến được phân xe cho bạn sẽ hiện ở đây.",
    done: "Chưa có chuyến nào về kho",
    doneDescription: "Chuyến đã về kho trong 30 ngày gần nhất sẽ hiện ở đây.",
  },
  noRead: "Tài khoản chưa được xem chuyến của tài xế.",
  stops: (count: number) => `${count} điểm giao`,
  cartons: (count: number) => `${count} thùng`,
  vehicle: "Xe",
  warehouse: "Kho xuất",
  departedAt: "Rời kho lúc",
  completedAt: "Về kho lúc",
  detailTitle: "Chuyến xe",
  stopsTitle: "Điểm giao",
  noStops: "Chuyến chưa có điểm giao nào.",
  order: "Đơn",
  customer: "Khách hàng",
  address: "Địa chỉ giao",
  receiver: "Người nhận",
  goods: "Hàng giao",
  line: (sku: string, name: string) => `${sku} · ${name}`,
  openMap: (address: string) => `Mở bản đồ tới ${address}`,
  call: (name: string) => `Gọi ${name}`,
  arrivedAt: (time: string) => `Đã tới nơi lúc ${time}`,
  arrivedProgress: (arrived: number, total: number) => `đã tới ${arrived}/${total}`,
  actions: { depart: "Rời kho", arrive: "Đã tới nơi", return: "Về kho" },
  confirmReturn: {
    title: "Xác nhận về kho",
    description:
      "Xe đã về tới kho xuất? Sau khi xác nhận, chuyến chuyển sang Đã về kho và không ghi thêm mốc nào.",
  },
  /** Lý do khoá / ghi chú thay cho nút (N7: hiện ngay dưới nút). */
  notes: {
    assigned:
      "Kho cần bàn giao hàng cho bạn trước. Sau khi bàn giao, bạn bấm Rời kho khi xe ra khỏi kho.",
    completed: "Chuyến đã về kho. Không còn mốc nào cần ghi.",
    noUpdate: "Tài khoản chưa được ghi mốc hành trình.",
    nothingToDo: "Chuyến chưa có thao tác nào cho bạn.",
    returnBlocked: (codes: readonly string[]) =>
      codes.length === 0
        ? "Còn điểm giao chưa có kết quả giao — chưa về kho được."
        : `Còn ${codes.length} điểm giao chưa có kết quả giao: ${codes.join(", ")}.`,
  },
  toast: {
    departed: "Đã ghi rời kho",
    arrived: "Đã ghi tới nơi",
    returned: "Đã ghi về kho",
  },
} as const;

/** Mã lỗi BE của `/driver/trips` → câu tiếng Việt (P4-api-contract, phần "Lỗi"). */
export const DRIVER_TRIP_ERROR_MESSAGES = {
  TRIP_NOT_DEPARTED: "Chuyến chưa rời kho — bấm Rời kho trước.",
  TRIP_SHIPMENTS_PENDING: "Còn điểm giao chưa có kết quả giao — chưa về kho được.",
  SHIPMENT_NOT_ON_TRIP: "Điểm giao này không thuộc chuyến của bạn.",
  SHIPMENT_ALREADY_SETTLED: "Điểm giao này đã có kết quả giao.",
  TRACKING_MILESTONE_ALREADY_RECORDED: "Mốc này đã được ghi.",
  TRACKING_MILESTONE_LOAD_NOT_DISPATCHED: "Chuyến chưa được bàn giao hoặc đã về kho.",
  OPTIMISTIC_LOCK: "Chuyến vừa thay đổi. Đã tải lại — kiểm tra rồi thử lại.",
  LOAD_NOT_FOUND: "Không tìm thấy chuyến, hoặc chuyến không được phân cho bạn.",
  FORBIDDEN: "Tài khoản không có quyền thao tác này.",
  NETWORK_ERROR: "Mất kết nối — mốc chưa được ghi. Thử lại khi có mạng.",
  generic: "Không ghi được mốc. Thử lại.",
} as const;
