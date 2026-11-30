/**
 * Màn phiếu nhận trên mobile: chuỗi web viết thẳng trong component (G18 — nguyên văn web, chờ web đưa vào
 * constants) và chuỗi chỉ mobile có (sắp xếp bằng sheet thay tiêu đề cột của bảng web).
 */
export const RECEIPT_MOBILE_LABELS = {
  // web ReceiptListBody / list/constants.ts
  searchPlaceholder: "Số phiếu nhận",
  emptyTitle: "Chưa có phiếu nhận",
  emptyDescription: "Chưa có lần nhận hàng nào. Phiếu nhập được lập theo Đơn sản xuất khi hàng về.",
  noResultsTitle: "Không tìm thấy kết quả",
  statusFilter: "Trạng thái",
  receivedFrom: "Nhận từ ngày",
  receivedTo: "Nhận đến ngày",
  clearProductionOrder: "Bỏ lọc Đơn sản xuất",
  // chỉ mobile: thứ tự sắp xếp (web sắp xếp bằng tiêu đề cột Số phiếu / Ngày nhận / Trạng thái)
  sort: {
    title: "Sắp xếp",
    receivedDesc: "Ngày nhận — mới nhất trước",
    receivedAsc: "Ngày nhận — cũ nhất trước",
    numberAsc: "Số phiếu — A → Z",
    statusAsc: "Trạng thái",
  },
} as const;
