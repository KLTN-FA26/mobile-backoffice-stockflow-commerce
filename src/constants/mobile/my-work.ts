/**
 * Nhãn màn "Việc của tôi" (owner MOB-TAB-0303): thẻ mở nhanh việc đang giao cho người đăng nhập.
 * Chỉ của mobile — web không có màn này.
 */
export const MY_WORK_LABELS = {
  seeAll: "Xem tất cả",
  retry: "Thử lại",
  /** Quiet, in the card: no toast. */
  loadFailed: "Chưa tải được việc này.",
  /** No card at all: the account holds none of the five permissions. */
  noCards: "Chưa có việc nào dành cho tài khoản này.",
  count: (shown: number, total: number) => (total > shown ? `${shown}/${total}` : String(total)),
  more: (rest: number) => `Còn ${rest} việc nữa`,
  cards: {
    picking: {
      title: "Lấy hàng",
      empty: "Bạn chưa có phiếu lấy hàng nào cần làm.",
    },
    packing: {
      title: "Kiểm thùng",
      empty: "Hàng chờ kiểm thùng của kho đang trống.",
      mine: "Bạn đang kiểm",
      queued: "Chờ kiểm",
      /** Cùng chữ với "Phiên kiểm thùng đang dở" của web (warehouse-floor): quét LPN x/n, kiểm xong y. */
      progress: (checked: number, labeled: number, total: number) =>
        `Đã quét ${checked}/${total} · đã kiểm ${labeled}`,
    },
    putaway: {
      title: "Cất hàng",
      empty: "Bạn chưa mở chuyến cất hàng nào.",
      tripTitle: "Chuyến cất hàng của tôi",
      progress: (placed: number, total: number) => `${placed}/${total} thùng đã cất`,
    },
    cycleCount: {
      title: "Kiểm kê",
      empty: "Bạn chưa được giao phiếu kiểm kê nào.",
    },
    loads: {
      title: "Xếp xe",
      empty: "Kho chưa có chuyến xe nào đang đặt xe hoặc xếp hàng.",
    },
  },
} as const;
