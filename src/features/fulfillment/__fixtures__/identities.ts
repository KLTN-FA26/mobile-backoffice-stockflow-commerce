/**
 * Mobile: the identities of web `__fixtures__/render.tsx` (whose render helpers need the web DOM stack). Same
 * permission sets, taken from the BE seed; keep in step with web.
 */
import {
  FULFILLMENT_PACKAGE_PERMISSIONS as PACK,
  FULFILLMENT_PACKING_PERMISSIONS as PACKING,
  FULFILLMENT_PICK_PERMISSIONS as PICK,
  FULFILLMENT_PICKING_PERMISSIONS as PICKING,
  FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS as ASSIGNMENT,
  FULFILLMENT_TASK_OVERSIGHT_PERMISSIONS as OVERSIGHT,
  ORDER_PERMISSIONS,
} from "@/constants";

import type { PermissionCode } from "@/lib/auth";

/** Người đăng nhập trong test = một bộ mã quyền (FE không đọc tên vai trò để quyết định quyền). */
export interface TestIdentity {
  permissions: readonly PermissionCode[];
  dataScope?: "WAREHOUSE" | "ALL";
  warehouses?: readonly { id: string; prefix: string }[];
}

const FLOOR_READ: PermissionCode[] = [...Object.values(PICK), ...Object.values(PACK)];
const FLOOR: PermissionCode[] = [
  ...FLOOR_READ,
  ...Object.values(PICKING),
  PACKING.read,
  PACKING.update,
];
const MANAGER: PermissionCode[] = [
  ...FLOOR,
  PACKING.approve,
  ...Object.values(ASSIGNMENT),
  OVERSIGHT.read,
];

/** Bộ quyền theo seed BE. Vai trò kho KHÔNG có sales-orders:READ. */
export const IDENTITIES = {
  warehouseStaff: { permissions: FLOOR },
  warehouseManager: { permissions: MANAGER },
  orderCoordinator: {
    permissions: [
      ...Object.values(PICK),
      ...Object.values(ASSIGNMENT),
      OVERSIGHT.read,
      ORDER_PERMISSIONS.viewPage,
      ORDER_PERMISSIONS.read,
    ],
  },
  qcStaff: { permissions: [PICK.read, PACK.read] },
} satisfies Record<string, TestIdentity>;
