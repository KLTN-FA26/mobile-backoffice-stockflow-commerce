/**
 * Chuyến của tài xế — zod DTO khớp BE `DriverTripRow` / `DriverTripDetail` (P4-api-contract, `/api/v1/driver/trips`) và input
 * của ba mốc (`{ version }`). Không có giá, tồn kho, đơn khác, POD (docs 09 §2). BE bỏ null khỏi JSON nên trường tuỳ chọn là
 * `nullish`. Enum khoan dung: giá trị lạ → `UNKNOWN` (không mở thao tác nào), màn không vỡ khi BE thêm trạng thái.
 */

import { z } from "zod";

import { DELIVERY_RESULTS } from "@/constants/mobile/driver-delivery";
import { DRIVER_TRIP_MILESTONES, DRIVER_TRIP_STATUSES } from "@/constants/mobile/driver-trip";

const isoInstant = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();

/** Trạng thái chuyến (docs 09 §5.2): ASSIGNED → DISPATCHED → COMPLETED; lạ → UNKNOWN. */
export const driverTripStatusSchema = z.enum([...DRIVER_TRIP_STATUSES, "UNKNOWN"]).catch("UNKNOWN");

export const driverTripRowSchema = z.object({
  loadId: z.string().min(1),
  code: z.string().min(1),
  status: driverTripStatusSchema,
  vehiclePlate: z.string().nullish(),
  vehicleTypeName: z.string().nullish(),
  warehouseName: z.string().nullish(),
  stopCount: count,
  packageCount: count,
  departedAt: isoInstant.nullish(),
  completedAt: isoInstant.nullish(),
  assignedAt: isoInstant.nullish(),
});

export const driverTripListSchema = z.array(driverTripRowSchema);

/** Một mã hàng của điểm giao: số thùng theo SKU (tên sản phẩm), không có giá. */
export const driverStopLineSchema = z.object({
  sku: z.string(),
  productName: z.string(),
  cartons: count,
});

/** Kết quả đã ghi của điểm giao (P5); giá trị lạ → `UNKNOWN` (vẫn chỉ xem, không mở form ghi). */
export const deliveryResultSchema = z.enum([...DELIVERY_RESULTS, "UNKNOWN"]).catch("UNKNOWN");

/**
 * Điểm giao = một shipment của chuyến. `status` là trạng thái shipment (BE `ShipmentStatus`) — hiển thị qua `StatusDot`
 * domain `shipment`, nên giữ nguyên chuỗi. `canArrive` do BE tính (BR-51: đã rời kho, shipment còn HANDED_OVER, chưa ARRIVED).
 */
export const driverStopSchema = z.object({
  shipmentId: z.string().min(1),
  shipmentCode: z.string().min(1),
  orderNumber: z.string().nullish(),
  customerName: z.string().nullish(),
  deliveryAddress: z.string().nullish(),
  receiverName: z.string().nullish(),
  receiverPhone: z.string().nullish(),
  status: z.string(),
  arrivedAt: isoInstant.nullish(),
  canArrive: z.boolean(),
  lines: z.array(driverStopLineSchema),
  cartonCount: count,
  // P5-api-contract: kết quả đã ghi (một lần mỗi shipment — BR-50) + `canRecord` do BE tính (đã ARRIVED, còn HANDED_OVER).
  // Thiếu `canRecord` (BE chưa có P5) = không ghi được: không mở form.
  result: deliveryResultSchema.nullish(),
  deliveredOn: z.iso.date().nullish(),
  receivedCartons: count.nullish(),
  refusedCartons: count.nullish(),
  missingCartons: count.nullish(),
  canRecord: z.boolean().default(false),
});

export const driverMilestoneSchema = z.object({
  milestone: z.enum([...DRIVER_TRIP_MILESTONES, "UNKNOWN"]).catch("UNKNOWN"),
  shipmentId: z.string().nullish(),
  recordedAt: isoInstant,
  recordedByName: z.string().nullish(),
  enteredOnBehalf: z.boolean(),
});

/**
 * Chi tiết chuyến. `canDepart` / `canReturn` / `stops[].canArrive` do BE tính theo luật mốc (BR-51, BR-55); app chỉ dùng để
 * hiện / khoá nút — Backend phải re-check ở mỗi POST. `pendingShipmentCodes`: shipment còn HANDED_OVER, lý do chặn "Về kho".
 */
export const driverTripDetailSchema = z.object({
  loadId: z.string().min(1),
  code: z.string().min(1),
  status: driverTripStatusSchema,
  version: z.number().int(),
  vehiclePlate: z.string().nullish(),
  vehicleTypeName: z.string().nullish(),
  warehouseName: z.string().nullish(),
  warehouseAddress: z.string().nullish(),
  dispatchedAt: isoInstant.nullish(),
  departedAt: isoInstant.nullish(),
  returnedAt: isoInstant.nullish(),
  completedAt: isoInstant.nullish(),
  canDepart: z.boolean(),
  canReturn: z.boolean(),
  pendingShipmentCodes: z
    .array(z.string())
    .nullish()
    .transform((codes) => codes ?? []),
  stops: z.array(driverStopSchema),
  milestones: z
    .array(driverMilestoneSchema)
    .nullish()
    .transform((list) => list ?? []),
});

/** Thân mọi POST mốc: khoá lạc quan của chuyến (OPTIMISTIC_LOCK khi lệch). */
export const driverTripVersionInputSchema = z.object({ version: z.number().int().nonnegative() });

/** Mốc theo chuyến (Rời kho, Về kho): chuyến nào + version gửi đi. */
export const driverTripMilestoneInputSchema = driverTripVersionInputSchema.extend({
  loadId: z.string().min(1),
});

/** Mốc theo điểm giao (Đã tới nơi — BR-51: một lần mỗi shipment). */
export const driverStopArrivalInputSchema = driverTripMilestoneInputSchema.extend({
  shipmentId: z.string().min(1),
});
