/**
 * Shipping (module 09) — zod DTO chuyến xe khớp BE `LoadRowResponse`, `LoadResponse`, `ManifestResponse`
 * (sau đợt bỏ gửi kiện 2026-11-08): không còn `mode`, COD, lệnh chuyển kho, bộ kiện / nhãn cũ. Trường riêng của
 * xe (kế hoạch, đặt xe, mã vận đơn) ở `ftl-schemas.ts`. Quy ước null / enum khoan dung như `schemas.ts`.
 */

import { z } from "zod";

import { LOAD_STATUSES } from "@/constants";
import { LOAD_STATUSES_AHEAD_OF_WEB } from "@/constants/mobile/loads";
import { bePageSchema } from "@/lib/api/page-schema";

import { ftlLoadFields, ftlManifestFields, ftlRowFields } from "./ftl-schemas";
import {
  count,
  isoInstant,
  measure,
  shipmentStatusSchema,
  tolerantEnum,
  warehouseRefFields,
} from "./schemas";

/**
 * Trạng thái chuyến đọc / lọc được: `LoadStatus` của web cộng ASSIGNED / COMPLETED (docs 09 §5.2, XR-2, BR-55) mà web develop chưa
 * có (mobile, P4 11/12/2026).
 */
export const LOAD_LIST_STATUSES = [...LOAD_STATUSES, ...LOAD_STATUSES_AHEAD_OF_WEB] as const;
export type LoadListStatus = (typeof LOAD_LIST_STATUSES)[number];

/** `LoadStatus` — giá trị lạ → UNKNOWN (không thao tác nào được mở). */
export const loadStatusSchema = tolerantEnum(LOAD_LIST_STATUSES);

/**
 * BE `LoadRowResponse.OrderRef` — một đơn có lô trên chuyến (LOAD-ORDER-0303). BE cũ chưa trả `orders` → `[]`;
 * `orderNumber` vắng thì chỉ còn id (không hiện id lên UI).
 */
export const beLoadRowOrderSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string().nullish(),
});

/**
 * BE `LoadRowResponse`. `packageCount`: kiện ĐÃ quét lên xe (không còn ai quét → 0 tới khi bàn giao); `expectedPackageCount`:
 * số kiện của xe theo kế hoạch xếp xe — cùng số với chi tiết chuyến, đúng cả trước và sau bàn giao.
 */
export const beLoadRowSchema = z.object({
  loadId: z.string(),
  code: z.string(),
  warehouseId: z.string(),
  ...warehouseRefFields,
  status: loadStatusSchema,
  vehiclePlate: z.string().nullish(),
  driverName: z.string().nullish(),
  shipmentCount: count,
  packageCount: count,
  expectedPackageCount: count,
  loadingStartedAt: isoInstant.nullish(),
  dispatchedAt: isoInstant.nullish(),
  version: z.number().int(),
  ...ftlRowFields,
});

export const beLoadPageSchema = bePageSchema(beLoadRowSchema);

/** BE `LoadResponse.Parcel` — một kiện của lô trên chuyến, đã quét lên xe chưa. */
export const beLoadParcelSchema = z.object({
  packageId: z.string(),
  /** `PKG-<số đơn>-<n>` — mã trên nhãn, mã quét. */
  labelCode: z.string(),
  /** LPN của thùng — mã vạch trên nhãn giao hàng; BE cũ chưa trả (nullish) thì FE chỉ khớp theo `labelCode`. */
  lpn: z.string().nullish(),
  /**
   * Mục 6 (SPEC-0212 §3): mã quét trên nhãn vận chuyển `<labelCode>-V<n>` — thứ xếp xe đọc. Hai cờ dưới mặc định `false`
   * để BE cũ (chưa có mục 6) không làm vỡ cả chuyến.
   */
  labelBarcode: z.string().nullish(),
  /** Nhãn đã in lại mà bản mới chưa được quét trên xe (BE `scanned_label_version != label_version`). */
  needsRescan: z.boolean().default(false),
  /** Thùng nhãn kiểu cũ: cần in lại nhãn. */
  needsReprint: z.boolean().default(false),
  weightKg: measure.nullish(),
  loaded: z.boolean(),
  loadedAt: isoInstant.nullish(),
  loadedBy: z.string().nullish(),
  /** Tên người quét kiện lên xe (#286) — BE cũ chưa trả thì vắng. */
  loadedByName: z.string().nullish(),
});

/** BE `LoadResponse.Shipment` — một lô giao trên xe; `taskId`: task đóng gói của đơn. */
export const beLoadShipmentSchema = z.object({
  shipmentId: z.string(),
  code: z.string(),
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  status: shipmentStatusSchema,
  packageCount: count,
  loadedCount: count,
  taskId: z.string().nullish(),
  packages: z.array(beLoadParcelSchema),
});

/**
 * BE `LoadResponse` — chuyến kèm biên bản: các lô, kiện của từng lô và kiện nào đã lên xe.
 * `version` gửi lại khi bàn giao (409 OPTIMISTIC_LOCK nếu đã đổi).
 */
export const beLoadSchema = z.object({
  loadId: z.string(),
  code: z.string(),
  warehouseId: z.string(),
  ...warehouseRefFields,
  status: loadStatusSchema,
  vehiclePlate: z.string().nullish(),
  driverName: z.string().nullish(),
  driverPhone: z.string().nullish(),
  loadingStartedAt: isoInstant.nullish(),
  loadingStartedBy: z.string().nullish(),
  loadingStartedByName: z.string().nullish(),
  dispatchedAt: isoInstant.nullish(),
  dispatchedBy: z.string().nullish(),
  dispatchedByName: z.string().nullish(),
  signatureRef: z.string().nullish(),
  handoverNote: z.string().nullish(),
  cancelledAt: isoInstant.nullish(),
  cancelReason: z.string().nullish(),
  shipmentCount: count,
  /** Kiện đã niêm phong của các lô trên biên bản. */
  expectedPackageCount: count,
  loadedPackageCount: count,
  version: z.number().int(),
  shipments: z.array(beLoadShipmentSchema),
  ...ftlLoadFields,
});

/* ── Biên bản in ─────────────────────────────────────────────────────── */

export const beManifestParcelSchema = z.object({
  labelCode: z.string(),
  weightKg: measure.nullish(),
  lengthCm: measure.nullish(),
  widthCm: measure.nullish(),
  heightCm: measure.nullish(),
  loaded: z.boolean(),
});

/** BE `ManifestResponse.Shipment` — không còn COD (docs 09 BR-08: không thu hộ khi giao). */
export const beManifestShipmentSchema = z.object({
  shipmentCode: z.string(),
  orderNumber: z.string().nullish(),
  recipientName: z.string().nullish(),
  recipientPhone: z.string().nullish(),
  deliveryAddress: z.string().nullish(),
  packageCount: count,
  weightKg: measure.nullish(),
  packages: z.array(beManifestParcelSchema),
});

/** BE `ManifestResponse` (docs 09 §3 "Biên bản bàn giao", §4.1 bước 3). */
export const beManifestSchema = z.object({
  loadCode: z.string(),
  status: loadStatusSchema,
  warehouseName: z.string().nullish(),
  warehouseAddress: z.string().nullish(),
  vehiclePlate: z.string().nullish(),
  driverName: z.string().nullish(),
  driverPhone: z.string().nullish(),
  signatureRef: z.string().nullish(),
  handoverNote: z.string().nullish(),
  dispatchedAt: isoInstant.nullish(),
  dispatchedByName: z.string().nullish(),
  shipments: z.array(beManifestShipmentSchema),
  shipmentCount: count,
  packageCount: count,
  totalWeightKg: measure.nullish(),
  printedAt: isoInstant,
  ...ftlManifestFields,
});

/** BE `ControlledCancelResponse` (SCRUM-474): chuyến vừa huỷ có kiểm soát và chuyến thay thế (null khi xe đã huỷ từ trước). */
export const beControlledCancelSchema = z.object({
  cancelled: beLoadSchema,
  replacement: beLoadSchema.nullish(),
});
