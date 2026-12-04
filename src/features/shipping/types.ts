import type { z } from "zod";

import type { TrackingMilestoneCode, UnloadReasonCode } from "@/constants";

import type {
  handoverWarningSchema,
  packDocumentSchema,
  pendingUnloadSchema,
  trackingMilestoneSchema,
} from "./ftl-schemas";
import type { carrierInputSchema } from "./carrier-schemas";
import type {
  bookingInputSchema,
  cancelBookingInputSchema,
  deliveryOutcomeInputSchema,
  driverInputSchema,
  handoverInputSchema,
  waybillInputSchema,
} from "./input-schemas";
import type {
  beLoadParcelSchema,
  beLoadRowSchema,
  beLoadSchema,
  beLoadShipmentSchema,
  beManifestSchema,
  beManifestShipmentSchema,
} from "./load-schemas";
import type { scanPreviewSchema } from "./scan-preview-schemas";
import type {
  beDocumentPackSchema,
  beLoadScanPreviewSchema,
  bePackDocumentSchema,
} from "./pack-schemas";
import type {
  beWaybillChangeSchema,
  beWaybillImportLineSchema,
  beWaybillImportRowSchema,
  beWaybillImportSchema,
  waybillImportFileInputSchema,
  waybillImportPreviewInputSchema,
} from "./waybill-schemas";
import type {
  beCarrierSchema,
  beShipmentParcelSchema,
  beShipmentRowSchema,
  beShipmentSchema,
  beShipmentStepSchema,
} from "./schemas";

export type Carrier = z.infer<typeof beCarrierSchema>;
export type ShipmentRow = z.infer<typeof beShipmentRowSchema>;
export type Shipment = z.infer<typeof beShipmentSchema>;
export type ShipmentParcel = z.infer<typeof beShipmentParcelSchema>;
export type ShipmentStep = z.infer<typeof beShipmentStepSchema>;

export type Load = z.infer<typeof beLoadSchema>;
export type LoadRow = z.infer<typeof beLoadRowSchema>;
export type LoadShipment = z.infer<typeof beLoadShipmentSchema>;
export type LoadParcel = z.infer<typeof beLoadParcelSchema>;
export type LoadDocumentPack = z.infer<typeof beDocumentPackSchema>;
export type PackDocument = z.infer<typeof bePackDocumentSchema>;
/** "Thử quét" của chuyến (BE-2): mã là gì — không ghi gì. */
export type LoadScanPreview = z.infer<typeof beLoadScanPreviewSchema>;
export type HandoverWarning = z.infer<typeof handoverWarningSchema>;
export type TrackingMilestone = z.infer<typeof trackingMilestoneSchema>;
export type PendingUnload = z.infer<typeof pendingUnloadSchema>;
export type Manifest = z.infer<typeof beManifestSchema>;
export type ManifestShipment = z.infer<typeof beManifestShipmentSchema>;
export type WaybillChange = z.infer<typeof beWaybillChangeSchema>;
export type WaybillImport = z.infer<typeof beWaybillImportSchema>;
export type WaybillImportLine = z.infer<typeof beWaybillImportLineSchema>;
export type WaybillImportRow = z.infer<typeof beWaybillImportRowSchema>;

/** Trạng thái chuyến BE gửi — gồm "UNKNOWN" khi BE thêm giá trị mới. */
export type LoadApiStatus = Load["status"];
export type ShipmentApiStatusValue = ShipmentRow["status"];

export type HandoverFormInput = z.input<typeof handoverInputSchema>;
export type HandoverValues = z.output<typeof handoverInputSchema>;
export type DriverFormInput = z.input<typeof driverInputSchema>;
export type DriverValues = z.output<typeof driverInputSchema>;
export type WaybillFormInput = z.input<ReturnType<typeof waybillInputSchema>>;
export type WaybillValues = z.output<ReturnType<typeof waybillInputSchema>>;
export type CarrierFormInput = z.input<typeof carrierInputSchema>;
export type CarrierValues = z.output<typeof carrierInputSchema>;
export type BookingFormInput = z.input<typeof bookingInputSchema>;
export type BookingValues = z.output<typeof bookingInputSchema>;
export type CancelBookingValues = z.output<typeof cancelBookingInputSchema>;
export type DeliveryOutcomeFormInput = z.input<typeof deliveryOutcomeInputSchema>;
export type DeliveryOutcomeValues = z.output<typeof deliveryOutcomeInputSchema>;

/** "Thử quét" của chuyến: `GET loads/{loadId}/scan-preview?code=` — chỉ đọc. */
export interface LoadScanPreviewInput {
  loadId: string;
  code: string;
}

/** Thân `POST loads/{id}/shipment-removals` (BE `ShipmentRemovalRequest`, "Gỡ lô khỏi xe", BR-40). */
export interface RemoveShipmentsInput {
  loadId: string;
  /** `version` của chuyến trên màn (409 OPTIMISTIC_LOCK nếu đã đổi). */
  expectedVersion: number;
  shipmentIds: readonly string[];
  note?: string;
}

/**
 * Thân `POST loads/{id}/handover` (BE-2, 04/12/2026; XUAT4-TICK): `version` của chuyến trên màn (409 OPTIMISTIC_LOCK nếu đã đổi),
 * `printId` của lần in đã tick, `confirmedDocuments` = `key` của MỌI chứng từ của lần in đó, không thừa không thiếu. Chữ ký ở
 * trên giấy: không còn người ký, mã biên bản, "đã ký".
 */
export interface HandoverLoadInput {
  loadId: string;
  version: number;
  values: HandoverValues;
}

export interface RecordOutcomeInput {
  shipmentId: string;
  values: DeliveryOutcomeValues;
}

/** Thân `POST loads/{id}/tracking-milestones` (BE `TrackingMilestoneRequest`, BE PR 569): `reportedAt` = lúc hãng báo (Instant ISO). */
export interface RecordMilestoneInput {
  loadId: string;
  milestone: TrackingMilestoneCode;
  reportedAt: string;
}

/** Nhập tay mã vận đơn của chuyến (BE `WaybillRequest`); sau khi rời kho là sửa mã, kèm `reason`. */
export interface RecordWaybillInput {
  loadId: string;
  values: WaybillValues;
}

export type WaybillImportPreviewInput = z.infer<typeof waybillImportPreviewInputSchema>;
export type WaybillImportFileInput = z.infer<typeof waybillImportFileInputSchema>;

export type { SaveCarrierInput } from "./carrier-request-schemas";

export interface CancelBookingInput {
  loadId: string;
  reason: string;
}

/** Dỡ một kiện của đơn đã huỷ khỏi xe: mã in trên nhãn. */
export interface UnloadPackageInput {
  loadId: string;
  packageCode: string;
}

/** Huỷ có kiểm soát MỘT xe đang xếp hàng (SCRUM-474 UNLOAD-DESIGN): mã lý do + ghi chú. */
export interface ControlledCancelLoadInput {
  loadId: string;
  reasonCode: UnloadReasonCode;
  note: string;
  /** Lô giao gỡ khỏi xe cùng lần huỷ (docs 09 §4.2 bước 9, BR-14 — `REMOVED_FROM_VEHICLE`); trống = giữ nguyên sơ đồ. */
  removedShipmentIds?: readonly string[];
}

/** Xác nhận dỡ một kiện không cần quét vì nhãn hỏng (quản lý kho): chọn theo `packageId`, ghi chú không bắt buộc. */
export interface OverrideUnloadInput {
  loadId: string;
  packageId: string;
  note?: string;
}

/** Kết quả huỷ có kiểm soát một xe: chuyến đã huỷ và chuyến thay thế (Chưa đặt xe, cùng sơ đồ). */
export interface ControlledCancelResult {
  cancelled: Load;
  replacement: Load | null;
}
