/**
 * Ghi kết quả giao (P5) — zod DTO của BE và thân request gửi đi, đúng P5-api-contract (phần "App tài xế"). Chỉ shape: luật
 * nghiệp vụ (BR-50, BR-52, BR-53) nằm ở `delivery-input-schemas.ts`, trên bản nháp của form.
 */

import { z } from "zod";

import {
  CARTON_OUTCOMES,
  CARTON_REFUSAL_REASONS,
  DELIVERY_FAILURE_REASONS,
  DELIVERY_RESULTS,
  INCIDENT_TYPES,
  UPLOAD_KINDS,
} from "@/constants/mobile/driver-delivery";

/** `GET /shipments/{id}/cartons` — một thùng của shipment trên chuyến này. */
export const shipmentCartonSchema = z.object({
  packageId: z.string().min(1),
  labelCode: z.string().nullish(),
  lpn: z.string().nullish(),
  sku: z.string().nullish(),
  productName: z.string().nullish(),
});

export const shipmentCartonListSchema = z.array(shipmentCartonSchema);

/**
 * `POST /uploads` → chỗ tải lên có chữ ký: PUT đúng các byte đã khai lên `uploadUrl` kèm `headers`. Hợp đồng P5 gọi là
 * `uploadUrl`; `UploadSlot` hiện có của BE (POD) gọi là `url` — đọc cả hai, ưu tiên `uploadUrl`.
 */
export const uploadSlotSchema = z
  .object({
    uploadId: z.string().min(1),
    uploadUrl: z.string().min(1).optional(),
    url: z.string().min(1).optional(),
    headers: z.record(z.string(), z.string()).nullish(),
    expiresAt: z.string().nullish(),
  })
  .refine((slot) => (slot.uploadUrl ?? slot.url) !== undefined, { path: ["uploadUrl"] })
  .transform((slot) => ({
    uploadId: slot.uploadId,
    uploadUrl: slot.uploadUrl ?? slot.url ?? "",
    headers: slot.headers ?? {},
  }));

export const uploadKindSchema = z.enum(UPLOAD_KINDS);

/** Khai báo file trước khi tải (cùng `UploadSlotRequest` của BE + `kind`); `sha256` là hex thường 64 ký tự. */
export const uploadRequestSchema = z.object({
  kind: uploadKindSchema,
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const cartonOutcomeRequestSchema = z.object({
  packageId: z.string().min(1),
  outcome: z.enum(CARTON_OUTCOMES),
  refusalReason: z.enum(CARTON_REFUSAL_REASONS).optional(),
  photoUploadIds: z.array(z.string()).optional(),
  note: z.string().optional(),
});

export const incidentDraftRequestSchema = z.object({
  type: z.enum(INCIDENT_TYPES),
  cause: z.string(),
  packageIds: z.array(z.string()).min(1),
  photoUploadIds: z.array(z.string()).optional(),
});

/** `POST /shipments/{shipmentId}/delivery` — `version` là version của chuyến. */
export const deliveryRecordRequestSchema = z.object({
  result: z.enum(DELIVERY_RESULTS),
  version: z.number().int().nonnegative(),
  podUploadIds: z.array(z.string()).optional(),
  reservation: z.string().optional(),
  failureReason: z.enum(DELIVERY_FAILURE_REASONS).optional(),
  failureNote: z.string().optional(),
  evidenceUploadIds: z.array(z.string()).optional(),
  cartons: z.array(cartonOutcomeRequestSchema).optional(),
  incidents: z.array(incidentDraftRequestSchema).optional(),
});

/** `POST /incidents` — sự cố rời trên đường (BR-53). */
export const incidentRequestSchema = incidentDraftRequestSchema.extend({
  shipmentId: z.string().optional(),
  version: z.number().int().nonnegative(),
});
