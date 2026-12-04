/**
 * Handover without scanning (BE-2, 04/12/2026) — zod DTOs the vehicle answer carries beyond the web's synced `load-schemas.ts`:
 * the pack of documents the web printed, and "Thử quét" of a vehicle. Mobile-only file so that `load-schemas.ts` stays within
 * the line limit; move into the synced file when web FE-2 merges. Same conventions as `schemas.ts` (null → absent, tolerant enum).
 */

import { z } from "zod";

import { isoInstant, tolerantEnum } from "./schemas";

/** BE `LoadResponse.PackDocument` — một chứng từ của bộ: `key` gửi lại khi bàn giao, `refCode` là mã nêu tên nó trên màn. */
export const bePackDocumentSchema = z.object({
  key: z.string(),
  kind: z.string(),
  refCode: z.string().nullish(),
});

/**
 * BE `LoadResponse.DocumentPack` (BE-2, 04/12/2026; docs 09 BR-37) — lần in gần nhất của bộ chứng từ bàn giao: ai in, lúc nào,
 * chuyến còn đúng như tờ giấy không (`current`) và các chứng từ phải tick. Null / vắng khi chưa in hoặc chuyến chưa đặt xe.
 * Mobile không in (MOB-LINK): chỉ đọc bộ để tick.
 */
export const beDocumentPackSchema = z.object({
  printId: z.string(),
  printedAt: isoInstant,
  printedBy: z.string().nullish(),
  printedByName: z.string().nullish(),
  current: z.boolean(),
  documents: z.array(bePackDocumentSchema),
});

/**
 * BE `ScanPreviewResponse` ("Thử quét" của chuyến, `GET loads/{id}/scan-preview?code=`, BE-2): mã là LPN, nhãn (phiên bản nào,
 * có phải mới nhất không) hay lạ; KHÔNG ghi gì. Cùng DTO với "Thử quét" ở trạm kiểm thùng (`carton-check-schemas.ts`): hai feature
 * không import nhau nên khai lại ở đây. `kind` lạ → UNKNOWN; BE chỉ gửi field có giá trị.
 */
export const beLoadScanPreviewSchema = z.object({
  kind: tolerantEnum(["LPN", "LABEL"] as const),
  code: z.string().nullish(),
  lpn: z.string().nullish(),
  labelCode: z.string().nullish(),
  scannedVersion: z.number().int().nullish(),
  currentVersion: z.number().int().nullish(),
  current: z.boolean().nullish(),
  orderNumber: z.string().nullish(),
  packageNo: z.number().int().nullish(),
  sku: z.string().nullish(),
  quantity: z.number().int().nullish(),
  cartonStatus: z.string().nullish(),
  shipmentCode: z.string().nullish(),
  loadCode: z.string().nullish(),
  inThisContext: z.boolean().catch(false).default(false),
});
