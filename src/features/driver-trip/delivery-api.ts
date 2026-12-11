/**
 * Ghi kết quả giao (P5) — BE `/api/v1/driver/trips/{loadId}` (P5-api-contract, phần "App tài xế"), quyền `driver-trips:UPDATE`
 * (đọc thùng: READ), chỉ chuyến của người gọi:
 *
 *   GET  /shipments/{shipmentId}/cartons   → ShipmentCarton[]
 *   POST /uploads   {kind, fileName, contentType, sizeBytes, sha256} → {uploadId, uploadUrl, headers}
 *   POST /shipments/{shipmentId}/delivery  DeliveryRecordRequest → DriverTripDetail
 *   POST /incidents IncidentRequest        → DriverTripDetail
 *
 * Gửi = tải từng file lên chỗ có chữ ký (băm SHA-256 + PUT bằng `expo-file-system`, `delivery-upload.ts`) rồi POST kết quả một lần.
 * Không có hàng đợi / gửi lại ngầm (chốt P5 q3): lỗi ở bước nào thì báo lỗi, tài xế bấm gửi lại.
 */

import { DRIVER_DELIVERY_API } from "@/constants/mobile/driver-delivery";

import { api } from "@/lib/api/client";

import {
  deliveryRecordRequestSchema,
  incidentRequestSchema,
  shipmentCartonListSchema,
  uploadSlotSchema,
} from "./delivery-schemas";
import { toDeliveryRequest, uploadJobs } from "./delivery-selectors";
import { uploadLocalFile } from "./delivery-upload";
import { driverTripDetailSchema } from "./schemas";

import type {
  DeliveryDraft,
  DriverTripDetail,
  IncidentRequest,
  LocalFile,
  ShipmentCarton,
  UploadKind,
  UploadRequest,
  UploadSlot,
} from "./types";

export async function listShipmentCartons(
  loadId: string,
  shipmentId: string,
  signal?: AbortSignal,
): Promise<ShipmentCarton[]> {
  const { data } = await api.get<unknown>(DRIVER_DELIVERY_API.cartons(loadId, shipmentId), {
    signal,
  });
  return shipmentCartonListSchema.parse(data);
}

export async function requestUploadSlot(
  loadId: string,
  declaration: UploadRequest,
): Promise<UploadSlot> {
  const { data } = await api.post<unknown>(DRIVER_DELIVERY_API.uploads(loadId), declaration);
  return uploadSlotSchema.parse(data);
}

/** Tải lần lượt từng file (một request một lúc — mạng điện thoại), trả `uri` → `uploadId`. */
async function uploadAll(
  loadId: string,
  jobs: readonly { kind: UploadKind; file: LocalFile }[],
): Promise<Map<string, string>> {
  const uploaded = new Map<string, string>();
  for (const job of jobs) {
    const id = await uploadLocalFile(job.file, (file) =>
      requestUploadSlot(loadId, { kind: job.kind, ...file }),
    );
    uploaded.set(job.file.uri, id);
  }
  return uploaded;
}

export interface SubmitDeliveryInput {
  loadId: string;
  shipmentId: string;
  /** Version của chuyến (khoá lạc quan). */
  version: number;
  /** Bản nháp đã qua `deliveryDraftSchema`. */
  draft: DeliveryDraft;
}

/** Ghi kết quả một điểm giao — một lần (BR-50; ghi lại ⇒ 409 `SHIPMENT_ALREADY_SETTLED`). */
export async function submitDelivery({
  loadId,
  shipmentId,
  version,
  draft,
}: SubmitDeliveryInput): Promise<DriverTripDetail> {
  const uploaded = await uploadAll(loadId, uploadJobs(draft));
  const body = deliveryRecordRequestSchema.parse(toDeliveryRequest(draft, uploaded, version));
  const { data } = await api.post<unknown>(DRIVER_DELIVERY_API.delivery(loadId, shipmentId), body);
  return driverTripDetailSchema.parse(data);
}

export interface SubmitIncidentInput {
  loadId: string;
  version: number;
  shipmentId: string;
  type: IncidentRequest["type"];
  cause: string;
  packageIds: string[];
  photos: LocalFile[];
}

/** Sự cố vận chuyển rời trên đường (BR-53). */
export async function submitIncident({
  loadId,
  photos,
  ...rest
}: SubmitIncidentInput): Promise<DriverTripDetail> {
  const uploaded = await uploadAll(
    loadId,
    photos.map((file) => ({ kind: "INCIDENT" as const, file })),
  );
  const body = incidentRequestSchema.parse({
    ...rest,
    cause: rest.cause.trim(),
    photoUploadIds: photos.map((file) => uploaded.get(file.uri) ?? ""),
  });
  const { data } = await api.post<unknown>(DRIVER_DELIVERY_API.incidents(loadId), body);
  return driverTripDetailSchema.parse(data);
}
