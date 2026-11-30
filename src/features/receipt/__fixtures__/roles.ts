/**
 * Bộ quyền theo vai trò cho test phiếu nhận — chép nguyên `RECEIPT_ROLE_PERMISSIONS` của web
 * (`src/features/receipt/__fixtures__/render.tsx`), tách riêng vì phần render của web dùng DOM.
 * Seed BE V20260903000100 + V20260929000100.
 */
import {
  GOODS_RECEIPT_PERMISSIONS,
  INVENTORY_ITEM_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS as SP,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";

const GR = GOODS_RECEIPT_PERMISSIONS;
const GR_WORK = [GR.viewPage, GR.read, GR.create, GR.update];

export const RECEIPT_ROLE_PERMISSIONS = {
  viewOnly: [GR.viewPage],
  // Xem phiếu nhưng không sửa (vd kế toán / Sales tra cứu)
  reader: [GR.viewPage, GR.read],
  // Seed BE: WAREHOUSE_STAFF — goods-receipts + inventory-inventory-items:READ (V20260928006000)
  // + seed V20261020000700: NV kho xem / in / in lại nhãn thùng (inventory-stock-packages VIEW_PAGE, READ, CREATE)
  warehouseStaff: [...GR_WORK, INVENTORY_ITEM_PERMISSIONS.read, SP.viewPage, SP.read, SP.create],
  // Seed BE: WAREHOUSE_MANAGER — goods-receipts + thùng (cả UPDATE) + production-orders:READ (baseline
  // V20261111000000) — chọn Đơn sản xuất khi lập phiếu, lấy dòng cần đếm (SCRUM-566)
  warehouseManager: [
    ...GR_WORK,
    PRODUCTION_ORDER_PERMISSIONS.read,
    INVENTORY_ITEM_PERMISSIONS.read,
    SP.viewPage,
    SP.read,
    SP.create,
    SP.update,
  ],
  // Seed BE: SALES_STAFF — đọc Đơn sản xuất nhưng không có goods-receipts (không lập / đếm phiếu)
  salesStaff: [PRODUCTION_ORDER_PERMISSIONS.read],
  // Xem phiếu và thùng nhưng không in nhãn
  cartonViewer: [GR.viewPage, GR.read, SP.viewPage, SP.read],
} satisfies Record<string, PermissionCode[]>;
