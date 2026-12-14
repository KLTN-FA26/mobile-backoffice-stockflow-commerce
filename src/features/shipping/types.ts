import type { z } from "zod";

import type { TrackingMilestoneCode } from "@/constants";

import type {
  documentPackSchema,
  handoverWarningSchema,
  loadVehicleSchema,
  packDocumentSchema,
  pendingUnloadSchema,
  trackingMilestoneSchema,
} from "./ftl-schemas";
import type { deliveryOutcomeInputSchema } from "./input-schemas";
import type {
  beLoadParcelSchema,
  beLoadRowSchema,
  beLoadSchema,
  beLoadShipmentSchema,
  beManifestSchema,
  beManifestShipmentSchema,
} from "./load-schemas";
import type {
  beWaybillImportLineSchema,
  beWaybillImportRowSchema,
  beWaybillImportSchema,
  waybillImportFileInputSchema,
  waybillImportPreviewInputSchema,
} from "./waybill-schemas";
import type {
  beShipmentParcelSchema,
  beShipmentRowSchema,
  beShipmentSchema,
  beShipmentStepSchema,
} from "./schemas";

export type ShipmentRow = z.infer<typeof beShipmentRowSchema>;
export type Shipment = z.infer<typeof beShipmentSchema>;
export type ShipmentParcel = z.infer<typeof beShipmentParcelSchema>;
export type ShipmentStep = z.infer<typeof beShipmentStepSchema>;

export type Load = z.infer<typeof beLoadSchema>;
export type LoadRow = z.infer<typeof beLoadRowSchema>;
export type LoadShipment = z.infer<typeof beLoadShipmentSchema>;
export type LoadParcel = z.infer<typeof beLoadParcelSchema>;
/** Xe của kế hoạch: loại xe + thùng xe + tải trọng (NC-1b), chỉ đọc. */
export type LoadVehicle = z.infer<typeof loadVehicleSchema>;
export type DocumentPack = z.infer<typeof documentPackSchema>;
export type PackDocument = z.infer<typeof packDocumentSchema>;
export type HandoverWarning = z.infer<typeof handoverWarningSchema>;
export type TrackingMilestone = z.infer<typeof trackingMilestoneSchema>;
export type PendingUnload = z.infer<typeof pendingUnloadSchema>;
export type Manifest = z.infer<typeof beManifestSchema>;
export type ManifestShipment = z.infer<typeof beManifestShipmentSchema>;
export type WaybillImport = z.infer<typeof beWaybillImportSchema>;
export type WaybillImportLine = z.infer<typeof beWaybillImportLineSchema>;
export type WaybillImportRow = z.infer<typeof beWaybillImportRowSchema>;

/** Trạng thái chuyến BE gửi — gồm "UNKNOWN" khi BE thêm giá trị mới. */
export type LoadApiStatus = Load["status"];
export type ShipmentApiStatusValue = ShipmentRow["status"];

export type DeliveryOutcomeFormInput = z.input<typeof deliveryOutcomeInputSchema>;
export type DeliveryOutcomeValues = z.output<typeof deliveryOutcomeInputSchema>;

export interface RecordOutcomeInput {
  shipmentId: string;
  values: DeliveryOutcomeValues;
}

/** Thân `POST loads/{id}/tracking-milestones` (BE `TrackingMilestoneRequest`, BE PR 569): `reportedAt` = lúc bên vận chuyển báo (Instant ISO). */
export interface RecordMilestoneInput {
  loadId: string;
  milestone: TrackingMilestoneCode;
  reportedAt: string;
}

export type WaybillImportPreviewInput = z.infer<typeof waybillImportPreviewInputSchema>;
export type WaybillImportFileInput = z.infer<typeof waybillImportFileInputSchema>;
