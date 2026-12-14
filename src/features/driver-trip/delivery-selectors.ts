/** Ghi kết quả giao (P5) — hàm thuần cho form và cho lần gửi (không side effect). */

import { DELIVERY_LABELS } from "@/constants/mobile/driver-delivery";

import { incidentRequiredPackageIds } from "./input-schemas";

import type {
  CartonDraft,
  DeliveryDraft,
  DeliveryRecordRequest,
  DriverStop,
  LocalFile,
  ShipmentCarton,
  UploadKind,
} from "./types";

/** Bản nháp mở form: chưa chọn kết quả, mọi thùng mặc định "Nhận" (09 §4.3 bước 4). */
export function emptyDeliveryDraft(cartons: readonly ShipmentCarton[]): DeliveryDraft {
  return {
    result: null,
    podPhotos: [],
    reservation: "",
    failureReason: null,
    failureNote: "",
    evidencePhotos: [],
    cartons: cartons.map((c) => ({
      packageId: c.packageId,
      outcome: "RECEIVED" as const,
      refusalReason: null,
      photos: [],
      note: "",
    })),
    incident: { type: null, cause: "", packageIds: [], photos: [] },
  };
}

/** Tên hiển thị của thùng: mã nhãn, rồi LPN, rồi mã thùng. */
export function cartonLabel(carton: Pick<ShipmentCarton, "packageId" | "labelCode" | "lpn">): string {
  return carton.labelCode || carton.lpn || carton.packageId;
}

export interface CartonCounts {
  received: number;
  refused: number;
  missing: number;
}

export function cartonCounts(cartons: readonly Pick<CartonDraft, "outcome">[]): CartonCounts {
  return {
    received: cartons.filter((c) => c.outcome === "RECEIVED").length,
    refused: cartons.filter((c) => c.outcome === "REFUSED").length,
    missing: cartons.filter((c) => c.outcome === "MISSING").length,
  };
}

/** Thùng có ghi từng thùng không: giao có ngoại lệ, hoặc thất bại vì khách từ chối cả lô. */
export function recordsCartons(draft: Pick<DeliveryDraft, "result" | "failureReason">): boolean {
  return (
    draft.result === "DELIVERED_WITH_EXCEPTIONS" ||
    (draft.result === "FAILED" && draft.failureReason === "REFUSED")
  );
}

/**
 * Danh sách thùng sau khi đổi kết quả / lý do: thất bại vì khách từ chối cả lô → mọi thùng thành Từ chối (giữ lý do, ảnh đã ghi —
 * 09 §4.3 bước 5); quay sang giao có ngoại lệ từ một danh sách toàn Từ chối → về mặc định Nhận; còn lại giữ nguyên.
 */
export function cartonsForChoice(
  cartons: readonly CartonDraft[],
  choice: Pick<DeliveryDraft, "result" | "failureReason">,
): CartonDraft[] {
  if (choice.result === "FAILED" && choice.failureReason === "REFUSED")
    return cartons.map((c) => ({ ...c, outcome: "REFUSED" as const }));
  const allRefused = cartons.length > 0 && cartons.every((c) => c.outcome === "REFUSED");
  if (choice.result === "DELIVERED_WITH_EXCEPTIONS" && allRefused)
    return cartons.map((c) => ({ ...c, outcome: "RECEIVED" as const }));
  return [...cartons];
}

/** Thùng của sự cố sau khi đổi một thùng: phủ đúng các thùng thiếu / hư (BR-53). */
export function incidentPackageIds(cartons: readonly CartonDraft[]): string[] {
  return incidentRequiredPackageIds(cartons);
}

export interface UploadJob {
  kind: UploadKind;
  file: LocalFile;
}

/** Mọi file cần tải lên cho kết quả đã chọn, theo loại (`kind`) của hợp đồng — bỏ phần không thuộc kết quả. */
export function uploadJobs(draft: DeliveryDraft): UploadJob[] {
  const of = (kind: UploadKind, list: readonly LocalFile[]) => list.map((file) => ({ kind, file }));
  const cartons = recordsCartons(draft) ? draft.cartons : [];
  const refusals = cartons.filter((c) => c.outcome === "REFUSED").flatMap((c) => c.photos);
  const incident = incidentRequiredPackageIds(cartons).length > 0 ? draft.incident.photos : [];
  const main =
    draft.result === "FAILED"
      ? of("FAILURE_EVIDENCE", draft.evidencePhotos)
      : of("POD", draft.podPhotos);
  return [...main, ...of("REFUSAL", refusals), ...of("INCIDENT", incident)];
}

const text = (value: string) => {
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

/** Thân `POST …/delivery` từ bản nháp đã hợp lệ và `uploadId` của từng file (theo `uri`). */
export function toDeliveryRequest(
  draft: DeliveryDraft,
  uploaded: ReadonlyMap<string, string>,
  version: number,
): DeliveryRecordRequest {
  if (draft.result === null) throw new Error("A delivery draft without a result cannot be sent");
  const ids = (list: readonly LocalFile[]) =>
    list.map((file) => {
      const id = uploaded.get(file.uri);
      if (id === undefined) throw new Error(`File not uploaded: ${file.name}`);
      return id;
    });
  const cartons = recordsCartons(draft) ? draft.cartons : [];
  const incidentIds = incidentRequiredPackageIds(cartons);
  const failed = draft.result === "FAILED";
  return {
    result: draft.result,
    version,
    podUploadIds: failed ? undefined : ids(draft.podPhotos),
    reservation: failed ? undefined : text(draft.reservation),
    failureReason: failed && draft.failureReason !== null ? draft.failureReason : undefined,
    failureNote: failed ? text(draft.failureNote) : undefined,
    evidenceUploadIds: failed ? ids(draft.evidencePhotos) : undefined,
    cartons:
      cartons.length === 0
        ? undefined
        : cartons.map((c) => ({
            packageId: c.packageId,
            outcome: c.outcome,
            refusalReason: c.outcome === "REFUSED" && c.refusalReason ? c.refusalReason : undefined,
            photoUploadIds: c.outcome === "REFUSED" ? ids(c.photos) : undefined,
            note: text(c.note),
          })),
    incidents:
      incidentIds.length === 0 || draft.incident.type === null
        ? undefined
        : [
            {
              type: draft.incident.type,
              cause: draft.incident.cause.trim(),
              packageIds: draft.incident.packageIds,
              photoUploadIds: ids(draft.incident.photos),
            },
          ],
  };
}

/** "Nhận 5 · Từ chối 1 · Thiếu 1" của điểm giao đã ghi; BE không trả số thùng thì không có dòng. */
export function stopCountsLine(
  stop: Pick<DriverStop, "receivedCartons" | "refusedCartons" | "missingCartons">,
): string | undefined {
  const { receivedCartons, refusedCartons, missingCartons } = stop;
  if (receivedCartons == null && refusedCartons == null && missingCartons == null) return undefined;
  return DELIVERY_LABELS.counts(receivedCartons ?? 0, refusedCartons ?? 0, missingCartons ?? 0);
}
