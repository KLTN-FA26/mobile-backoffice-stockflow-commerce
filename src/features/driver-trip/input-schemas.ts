/**
 * Bản nháp của form ghi kết quả giao và form sự cố (P5) — luật nghiệp vụ trích docs 09 §4.3 (bước 2–5, 9), BR-50, BR-52, BR-53.
 * Ảnh trong bản nháp là file trên máy (chưa tải lên); lúc gửi mới xin chỗ tải và đổi thành `uploadId` (`delivery-api.ts`).
 * Backend phải re-check mọi luật dưới đây (P5-api-contract, phần "Lỗi").
 */

import { z } from "zod";

import {
  CARTON_OUTCOMES,
  CARTON_REFUSAL_REASONS,
  DAMAGE_REFUSAL_REASONS,
  DELIVERY_FAILURE_REASONS,
  DELIVERY_LIMITS as LIM,
  DELIVERY_RESULTS,
  DELIVERY_VALIDATION as V,
  INCIDENT_TYPES,
} from "@/constants/mobile/driver-delivery";

/** Một ảnh / PDF trên máy: chụp bằng camera hoặc chọn từ file. */
export const localFileSchema = z.object({
  uri: z.string().min(1),
  name: z.string().min(1),
  contentType: z.string().min(1),
});

const files = z.array(localFileSchema);

export const cartonDraftSchema = z.object({
  packageId: z.string().min(1),
  outcome: z.enum(CARTON_OUTCOMES),
  refusalReason: z.enum(CARTON_REFUSAL_REASONS).nullable(),
  photos: files,
  note: z.string(),
});

export const incidentDraftSchema = z.object({
  type: z.enum(INCIDENT_TYPES).nullable(),
  cause: z.string(),
  packageIds: z.array(z.string()),
  photos: files,
});

export const deliveryDraftShape = z.object({
  result: z.enum(DELIVERY_RESULTS).nullable(),
  podPhotos: files,
  reservation: z.string(),
  failureReason: z.enum(DELIVERY_FAILURE_REASONS).nullable(),
  failureNote: z.string(),
  evidencePhotos: files,
  cartons: z.array(cartonDraftSchema),
  incident: incidentDraftSchema,
});

type CartonDraft = z.infer<typeof cartonDraftSchema>;
type DeliveryDraft = z.infer<typeof deliveryDraftShape>;
type Path = (string | number)[];

const DAMAGE: readonly string[] = DAMAGE_REFUSAL_REASONS;

/**
 * BR-53 (docs 09 §4.3 bước 4, 9): thùng `MISSING`, hoặc `REFUSED` vì hư (`WET` / `TORN` / `CRUSHED`), bắt buộc nằm trong một sự
 * cố vận chuyển. `WRONG_ITEM` là lỗi xếp hàng, không phải hư trên đường: không cần sự cố.
 */
export function incidentRequiredPackageIds(cartons: readonly CartonDraft[]): string[] {
  return cartons
    .filter(
      (c) =>
        c.outcome === "MISSING" ||
        (c.outcome === "REFUSED" && c.refusalReason !== null && DAMAGE.includes(c.refusalReason)),
    )
    .map((c) => c.packageId);
}

const issue = (ctx: z.RefinementCtx, path: Path, message: string) =>
  ctx.addIssue({ code: "custom", path, message });

const tooLong = (text: string, max: number) => text.trim().length > max;

/** `min`–5 file (BR-50: POD và ảnh bằng chứng 1–5; ảnh thùng, ảnh sự cố tối đa 5). */
function checkCount(
  ctx: z.RefinementCtx,
  list: readonly unknown[],
  path: Path,
  min: number,
  message: string,
) {
  if (list.length < min) issue(ctx, path, message);
  else if (list.length > LIM.maxFiles) issue(ctx, path, V.photosMax);
}

/** BR-50 (09 §4.3 bước 4, 5): ghi đủ MỌI thùng của shipment trên chuyến, mỗi thùng một lần. */
function checkCoverage(ctx: z.RefinementCtx, cartons: readonly CartonDraft[], expected: readonly string[]) {
  const ids = cartons.map((c) => c.packageId);
  const exact =
    ids.length === expected.length &&
    new Set(ids).size === ids.length &&
    expected.every((id) => ids.includes(id));
  if (!exact) issue(ctx, ["cartons"], V.cartonsIncomplete);
}

/** BR-52 (09 §4.3 bước 2): thùng từ chối bắt buộc chọn lý do theo tiêu chí và chụp ảnh. */
function checkCartons(ctx: z.RefinementCtx, cartons: readonly CartonDraft[]) {
  cartons.forEach((carton, i) => {
    if (carton.outcome === "REFUSED") {
      if (carton.refusalReason === null) issue(ctx, ["cartons", i, "refusalReason"], V.refusalReason);
      checkCount(ctx, carton.photos, ["cartons", i, "photos"], 1, V.refusalPhoto);
    }
    if (tooLong(carton.note, LIM.noteMax)) issue(ctx, ["cartons", i, "note"], V.noteMax);
  });
}

/** BR-53 (09 §4.3 bước 9): có thùng thiếu / hư → khối sự cố đủ loại, nguyên nhân, phủ mọi thùng đó. */
function checkIncident(ctx: z.RefinementCtx, draft: DeliveryDraft) {
  const required = incidentRequiredPackageIds(draft.cartons);
  if (required.length === 0) return;
  const { incident } = draft;
  if (incident.type === null) issue(ctx, ["incident", "type"], V.incidentType);
  if (incident.cause.trim() === "") issue(ctx, ["incident", "cause"], V.incidentCause);
  else if (tooLong(incident.cause, LIM.causeMax)) issue(ctx, ["incident", "cause"], V.causeMax);
  if (!required.every((id) => incident.packageIds.includes(id)))
    issue(ctx, ["incident", "packageIds"], V.incidentCoverage);
  checkCount(ctx, incident.photos, ["incident", "photos"], 0, V.photosMax);
}

function checkFailure(ctx: z.RefinementCtx, draft: DeliveryDraft, expected: readonly string[]) {
  // BR-50 (09 §4.3 bước 5): lý do bắt buộc, 1–5 ảnh bằng chứng bắt buộc, ghi chú bắt buộc với OTHER
  if (draft.failureReason === null) issue(ctx, ["failureReason"], V.reasonRequired);
  checkCount(ctx, draft.evidencePhotos, ["evidencePhotos"], LIM.minFiles, V.evidenceCount);
  if (draft.failureReason === "OTHER" && draft.failureNote.trim() === "")
    issue(ctx, ["failureNote"], V.noteRequired);
  if (tooLong(draft.failureNote, LIM.noteMax)) issue(ctx, ["failureNote"], V.noteMax);
  if (draft.failureReason !== "REFUSED") return;
  // 09 §4.3 bước 5: khách từ chối mọi thùng → vẫn ghi lý do từ chối từng thùng (kèm ảnh); thùng hư có sự cố (BR-53)
  checkCoverage(ctx, draft.cartons, expected);
  if (draft.cartons.some((c) => c.outcome !== "REFUSED")) issue(ctx, ["cartons"], V.allRefused);
  checkCartons(ctx, draft.cartons);
  checkIncident(ctx, draft);
}

function checkException(ctx: z.RefinementCtx, draft: DeliveryDraft, expected: readonly string[]) {
  checkCoverage(ctx, draft.cartons, expected);
  // 09 §4.3 bước 4: ít nhất một thùng nhận VÀ ít nhất một thùng từ chối / thiếu (từ chối hết → Giao thất bại, REFUSED)
  const received = draft.cartons.some((c) => c.outcome === "RECEIVED");
  const notReceived = draft.cartons.some((c) => c.outcome !== "RECEIVED");
  if (!received || !notReceived) issue(ctx, ["cartons"], V.exceptionShape);
  checkCartons(ctx, draft.cartons);
  checkIncident(ctx, draft);
}

/** Bản nháp hợp lệ của một điểm giao; `expectedPackageIds` = các thùng của shipment trên chuyến (`GET …/cartons`). */
export function deliveryDraftSchema(expectedPackageIds: readonly string[]) {
  return deliveryDraftShape.superRefine((draft, ctx) => {
    if (draft.result === null) {
      issue(ctx, ["result"], V.resultRequired);
      return;
    }
    if (draft.result === "FAILED") {
      checkFailure(ctx, draft, expectedPackageIds);
      return;
    }
    // BR-50 (09 §4.3 bước 3, 4): POD 1–5 ảnh / PDF bắt buộc khi có thùng nhận; bảo lưu ≤ 1000 ký tự
    checkCount(ctx, draft.podPhotos, ["podPhotos"], LIM.minFiles, V.podCount);
    if (tooLong(draft.reservation, LIM.reservationMax)) issue(ctx, ["reservation"], V.reservationMax);
    if (draft.result === "DELIVERED_WITH_EXCEPTIONS") checkException(ctx, draft, expectedPackageIds);
  });
}

/** Sự cố rời trên đường (BR-53, 09 §4.3 bước 9): điểm giao, loại, nguyên nhân, ≥ 1 thùng, ảnh tuỳ chọn (≤ 5). */
export const incidentInputSchema = z.object({
  shipmentId: z.string().min(1, V.incidentStop),
  type: z
    .enum(INCIDENT_TYPES)
    .nullable()
    .refine((type) => type !== null, V.incidentType),
  cause: z.string().trim().min(1, V.incidentCause).max(LIM.causeMax, V.causeMax),
  packageIds: z.array(z.string()).min(1, V.incidentCartons),
  photos: files.max(LIM.maxFiles, V.photosMax),
});
