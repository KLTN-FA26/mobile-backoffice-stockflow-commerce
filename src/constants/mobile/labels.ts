/**
 * Chuỗi hiển thị chỉ của mobile (không có ở web). Một object duy nhất: các task sau thêm nhóm lồng
 * nhau (vd `auth: {...}`, `scan: {...}`) vào đây thay vì tạo file nhãn mới. Các khoá phẳng bên dưới
 * là nhãn dùng chung của component `components/shared`.
 */
export const MOBILE_LABELS = {
  // Chung
  offline: "Mất kết nối — thay đổi chưa được lưu",
  traceId: "Mã tra cứu",
  retry: "Thử lại",
  refetching: "Đang tải lại",
  loading: "Đang tải",
  loadingMore: "Đang tải thêm",
  refetchFailed: "Không tải lại được dữ liệu mới nhất.",

  // Nhập liệu & lớp phủ (SearchField, FilterChips, FilterSheet, SelectSheet, ConfirmSheet…)
  search: "Tìm kiếm",
  searchPlaceholder: "Tìm…",
  clearSearch: "Xoá tìm kiếm",
  filter: "Bộ lọc",
  removeFilter: (label: string) => `Bỏ ${label}`,
  apply: "Áp dụng",
  reset: "Đặt lại",
  cancel: "Huỷ",
  confirm: "Xác nhận",
  done: "Xong",
  processing: "Đang xử lý…",
  reasonLabel: "Lý do",
  reasonPlaceholder: "Nhập lý do…",
  chooseDate: "Chọn ngày",
  clearField: (label: string) => `Xoá ${label}`,
  decrease: (label: string) => `Giảm ${label}`,
  increase: (label: string) => `Tăng ${label}`,

  // Danh sách rỗng / không tìm thấy
  clearFilters: "Bỏ bộ lọc",
  noResultsTitle: "Không tìm thấy kết quả",
  notFoundTitle: "Không tìm thấy dữ liệu",

  // Màn chưa có
  comingSoonTag: "Đang phát triển",
  comingSoonTitle: "Đang phát triển",
  comingSoonDescription: "Tính năng này đang được phát triển trên hệ thống.",
  portPendingDescription: "Màn hình đang được chuyển sang ứng dụng di động.",

  // Việc chỉ làm được trên web
  loadPlanOnWeb: "Lập kế hoạch xe thực hiện trên web",
  estimateOnWeb: "Ước tính xe thực hiện trên web",
  printOnWeb: "In trên web",

  // Điều hướng. Mục hub nào web đã có hằng số (vd `UI_LABELS.receipt.pageTitle`) thì `nav-config.ts`
  // dùng thẳng hằng số đó; ở đây chỉ có nhãn và tooltip tiếng Anh mà `BackofficeShell.tsx` của web gõ
  // thẳng trong component (G18).
  tabs: {
    // Owner MOB-TAB-0303: the shell has three tabs — Chức năng (default), Việc của tôi, Tài khoản.
    functions: "Chức năng",
    myWork: "Việc của tôi",
    // The three work groups are the sections of the Chức năng screen (their order and items are NAV_GROUPS).
    inbound: "Nhập hàng",
    warehouse: "Kho",
    fulfillment: "Thực hiện đơn",
    account: "Tài khoản",
  },
  nav: {
    // Chủ dự án 2026-11-30: hai mục riêng trên hub Nhập hàng, chuyến trước
    putawayTrip: "Cất theo chuyến",
    putawayOne: "Cất từng thùng",
    warehouseMap: "Kho map & slotting",
    slotting: "Gợi ý vị trí",
    adjustments: "Điều chỉnh tồn",
    movements: "Lịch sử biến động",
    /** Dòng phụ của mục hub = tooltip menu web, nguyên văn. */
    tooltips: {
      receipts: "Goods receipts",
      returns: "Return receipts",
      putawayTrip: "Putaway trips",
      putaway: "Putaway",
      inventory: "Inventory Overview",
      inventoryItems: "Inventory items",
      warehouseMap: "Warehouse Map",
      slotting: "Slotting Suggestions",
      moves: "Intra-warehouse Moves",
      // Web shows the cycle counts as a workspace page without a tooltip; the hub needs a second line
      cycleCounts: "Cycle counts",
      adjustments: "Stock adjustments",
      movements: "Stock movement history",
      orders: "Orders",
      picking: "Picking",
      packing: "Packing",
      putBacks: "Put-back",
      shipments: "Shipments waiting for dispatch",
      loads: "Loading & vehicle handover",
    },
  },

  // Khung ứng dụng: cấu hình, đăng nhập, phiên. "Đang xác minh phiên đăng nhập", lỗi xác minh và
  // "Thử lại" đã có ở web (`AUTH_UI`), nên không chép lại ở đây.
  /** Tên thương hiệu hiển thị trong app (chủ dự án 2026-11-30, như web `BRAND.name`). */
  appName: "StockFlowCommerce",
  login: {
    title: "Đăng nhập",
    username: "Tên đăng nhập",
    password: "Mật khẩu",
    submit: "Đăng nhập",
    showPassword: "Hiện mật khẩu",
    retryIn: (seconds: number) => `Thử lại sau ${seconds} giây`,
    /** Tài khoản không có vai trò Nhân viên kho hay Tài xế (chủ dự án chốt 2026-11-30; P4 11/12/2026 thêm tài xế). */
    staffOnly:
      "Ứng dụng di động chỉ dành cho nhân viên kho và tài xế. Vai trò khác dùng hệ thống web.",
    /** Dòng cuối khung đăng nhập (web `LOGIN_UI.footerNotice`). */
    footerNotice: "Chỉ dành cho người dùng được cấp quyền.",
    copyright: (year: number) => `© ${year}`,
  },
  relogin: {
    title: "Phiên đăng nhập đã hết hạn",
    description: "Đăng nhập lại để tiếp tục — màn hình hiện tại được giữ nguyên.",
    signOut: "Đăng xuất",
  },
  sessionExpiry: {
    warning: (minutes: number) =>
      `Phiên sắp hết hạn (còn ${minutes} phút) — đăng nhập lại để không gián đoạn`,
    action: "Đăng nhập lại",
  },
  config: {
    title: "Thiếu cấu hình máy chủ",
    description: "Đặt EXPO_PUBLIC_API_URL (gồm /api/v1) rồi khởi động lại ứng dụng.",
  },

  // Kho làm việc (N9): chọn một lần sau đăng nhập, đổi ở chip trên header hub
  workingWarehouse: {
    title: "Chọn kho làm việc",
    description: "Chọn kho bạn làm trong ca này. Đổi lại được ở góc trên các màn chính.",
    section: "Kho làm việc",
    switchLabel: "Đổi kho làm việc",
    emptyTitle: "Tài khoản chưa được gán kho",
    emptyDescription: "Liên hệ quản lý kho để được gán kho, hoặc đăng xuất.",
  },

  // Hub các tab (chủ dự án 2026-11-30, ảnh mẫu thứ hai)
  hub: {
    greeting: "Xin chào,",
    searchPlaceholder: "Tìm chức năng…",
    section: "Chức năng",
    noMatch: "Không có chức năng nào khớp",
  },

  // Chuyến xe (P5, chủ dự án duyệt 2026-12-01)
  loads: {
    noRead: "Tài khoản chưa được xem chuyến xe.",
    filters: "Lọc chuyến xe",
    statusAll: "Mọi trạng thái",
    status: "Trạng thái",
    progress: (loaded: number) => `${loaded} kiện đã lên xe`,
    shipments: (count: number) => `${count} lô giao`,
    planLine: (plan: string, seq: number | null) => (seq == null ? plan : `${plan} · Xe số ${seq}`),
    plate: "Biển số xe",
    /** NC-1b: the vehicle the load plan put on this load (read only; changed by "Đổi loại xe" in the plan on the web). */
    vehicleType: "Loại xe",
    cargoBox: "Thùng xe (D × R × C)",
    payload: "Tải trọng",
    cargoBoxValue: (length: number, width: number, height: number) =>
      `${length} × ${width} × ${height} mm`,
    payloadValue: (kg: number) => `${kg} kg`,
    driver: "Tài xế",
    plan: "Kế hoạch xếp xe",
    /** BE-2: nothing is scanned onto the truck, so no "loaded" count — only how many parcels the lots hold. */
    parcels: (count: number) => `${count} kiện`,
    /** P4 (11/12/2026): a load not assigned a vehicle yet (assigning is done on the web). */
    notAssigned: "Chưa phân xe",
    onWeb:
      "Phân xe & tài xế, in bộ chứng từ, xác nhận bàn giao, gỡ lô khỏi xe, huỷ chuyến: thực hiện trên web.",
    lotError: (lot: string, message: string) => `Lô ${lot}: ${message}`,
  },

  // Tab Tài khoản
  account: {
    title: "Tài khoản",
    /** Tiêu đề nhóm của tab Tài khoản (chủ dự án 2026-11-30, kiểu Settings). */
    sections: {
      warehouse: "Kho làm việc",
      scan: "Quét mã",
      session: "Phiên & phiên bản",
    },
    defaultWarehouse: "Kho làm việc",
    defaultWarehouseHint: "Mọi màn làm việc trong kho này. Đổi được ở góc trên các màn chính.",
    noWarehouse: "Chưa chọn",
    /** Một kho trong danh sách chọn: "MÃ · Tên". */
    warehouseOption: (code: string, name: string) => `${code} · ${name}`,
    /** Các vai trò của người dùng, một dòng. */
    roles: (roles: readonly string[]) => roles.join(", "),
    theme: "Giao diện",
    themeSystem: "Theo hệ thống",
    themeLight: "Sáng",
    themeDark: "Tối",
    sound: "Âm thanh khi quét",
    haptics: "Rung khi quét",
    sessionRemaining: (hours: number, minutes: number) => `Phiên còn ${hours} giờ ${minutes} phút`,
    version: "Phiên bản",
    /** Khi bản dựng không báo số phiên bản (không để trống ô). */
    versionUnknown: "—",
    signOut: "Đăng xuất",
    signOutConfirm: "Đăng xuất khỏi thiết bị này?",
  },

  // Màn bị lỗi khi hiển thị (route error boundary): khác với lỗi tải dữ liệu.
  renderError: {
    title: "Màn hình gặp lỗi",
    description: "Đã xảy ra lỗi khi hiển thị màn hình này.",
    home: "Về trang đầu",
  },

  // Quét mã: ô quét (`ScanField`), màn camera (`CameraScanner`) và mục "Kiểm tra quét mã" ở tab
  // Tài khoản. Câu chữ phản hồi của từng trạm (đúng/sai) là của web, không nằm ở đây.
  scan: {
    openCamera: "Mở camera quét mã",
    // Ngắn: ô quét dùng font mono rộng, câu dài bị cắt. "Bấm Enter" nằm ở `typeHint` (gợi ý cho screen reader).
    placeholder: "Quét hoặc nhập mã",
    typeHint: "Quét hoặc nhập mã rồi bấm Enter",
    clear: "Xoá mã",
    close: "Đóng",
    permissionTitle: "Cần quyền camera để quét mã",
    allowCamera: "Cho phép dùng camera",
    permissionDenied: "Bạn đã tắt quyền camera. Mở Cài đặt để bật lại, hoặc nhập mã bằng tay.",
    openSettings: "Mở Cài đặt",
    typeInstead: "Nhập tay",
    testTitle: "Kiểm tra quét mã",
    testHint: "Quét thử một mã để kiểm tra camera, âm báo và rung.",
    lastCode: "Mã vừa đọc",
    // Lỗi tạm thời khi gửi mã (mạng, 5xx): giữ mã để gửi lại (scanning.md)
    resend: "Gửi lại lần quét này",
    skip: "Bỏ qua",
    pendingCode: (code: string) => `Chưa gửi được mã ${code}`,
    // Ô đầu của cặp hai mã (thùng → bin, bin → thùng) nhận mã: báo đã nhận, con trỏ sang ô kế tiếp
    accepted: (code: string) => `Đã nhận ${code}`,
    // Khung ngắm kiểu máy quét cầm tay trên camera
    aim: "Đưa mã vạch vào giữa khung",
    aimContinuous: "Quét liên tục — đưa lần lượt từng mã vào khung",
    torchOn: "Bật đèn pin",
    torchOff: "Tắt đèn pin",
    // Đo thời gian quét — chỉ bản build thử có EXPO_PUBLIC_SCAN_TIMING=1 (use-scan-timing)
    timingFromReady: (seconds: string, skipped: number) =>
      `Đọc được sau ${seconds} s từ lúc camera sẵn sàng · bỏ ${skipped} khung có mã`,
    timingFromScan: (seconds: string, skipped: number) =>
      `Đọc được sau ${seconds} s từ mã trước · bỏ ${skipped} khung có mã`,
  },

  // Cất hàng: web chọn kho theo tab bản đồ kho (đường dẫn); mobile chọn kho trên màn (N9).
  putaway: {
    warehouse: "Kho",
    chooseWarehouse: "Chọn kho để xem thùng chờ cất",
    noWarehouseAccess: "Tài khoản chưa có quyền xem danh mục kho nên chưa chọn được kho làm việc.",
    tripHint: "Quét nhiều thùng lên xe — hệ thống gán ô kệ và sắp lộ trình",
    routeOnMap: "Xem lộ trình trên bản đồ",
  },

  // Trả về kệ: web mở hộp thoại từ dòng của hàng chờ; mobile mở một màn (quét LPN) theo id dòng.
  putBack: {
    lineGone: "Dòng này không còn trong hàng chờ trả về kệ (đã trả, hoặc thuộc kho khác).",
    backToQueue: "Về hàng chờ trả về kệ",
  },

  // Di chuyển nội bộ: web gợi ý vị trí đích bằng `<datalist>` ngay trong ô nhập; mobile mở một sheet riêng.
  move: {
    pickDestination: "Chọn vị trí trong kho",
    destinationRequired: "Quét, nhập (rồi bấm Enter) hoặc chọn vị trí đích.",
    noWarehouseAccess: "Tài khoản chưa có quyền xem danh mục kho nên chưa chọn được kho làm việc.",
    warehouseInactive:
      "Kho đang chọn không còn hoạt động hoặc bạn không phụ trách — chọn kho khác.",
  },
  cycleCount: {
    chooseWarehouse: "Mọi kho",
    statusAll: "Mọi trạng thái",
    filters: "Lọc phiếu kiểm kê",
    lineCount: (counted: number, total: number) => `Đã đếm ${counted}/${total}`,
    triggerLine: (trigger: string, warehouse: string | null) =>
      warehouse ? `${trigger} · ${warehouse}` : trigger,
    managerOnWeb: "Huỷ phiếu và yêu cầu đếm lại do quản lý kho thực hiện trên web.",
  },
  warehouseMap: {
    title: "Bản đồ kho",
    chooseWarehouse: "Chọn kho để xem bản đồ",
    chooseWarehouseDescription:
      "Chọn một kho ở ô phía trên; đặt kho mặc định ở tab Tài khoản để lần sau mở thẳng.",
    allInactive: "Mọi kệ và khu vực của kho đã ngừng dùng — bật công tắc phía trên để xem.",
    places: "Kệ và khu vực",
    searchPlaces: "Tìm mã hoặc tên kệ, khu vực",
    noPlaceMatch: "Không có kệ hay khu vực nào khớp.",
    tapHint:
      "Chạm vào kệ hoặc khu vực trên bản đồ, hoặc chọn trong danh sách bên dưới để xem chi tiết.",
    binContents: (code: string) => `Hàng trong ${code}`,
    viewBin: (code: string) => `Xem hàng trong ${code}`,
    viewOnMap: "Xem trên bản đồ",
    viewOnMapFor: (code: string) => `Xem ${code} trên bản đồ`,
    focusTitle: "Vị trí cần tới",
    focusShelf: (shelf: string, level: number) => `Kệ ${shelf} · tầng ${level}`,
    focusArea: (area: string) => `Khu vực ${area}`,
    focusMissing: (code: string) => `Không thấy ${code} trên bản đồ của kho này.`,
    openPlace: "Xem chi tiết",
    selected: "Đang chọn",
    fullscreen: "Xem bản đồ toàn màn hình",
    exitFullscreen: "Thoát toàn màn hình",
  },
} as const;
