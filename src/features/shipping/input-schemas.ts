/**
 * Shipping — Input schemas (kết quả giao). Giới hạn độ dài theo BE `DeliveryOutcomeRequest`. Backend phải re-check mọi rule dưới đây.
 * Mobile (P4, 11/12/2026): đặt xe, nhập tài xế, huỷ đặt xe và xác nhận bàn giao đã gỡ khỏi app — kho làm chuyến trên web.
 */

import { z } from "zod";

import {
  DELIVERY_OUTCOMES,
  ORDER_DELIVERY_FAILURE_REASONS,
  SHIPPING_FIELD_MESSAGES as MSG,
  SHIPPING_LIMITS,
} from "@/constants";

const L = SHIPPING_LIMITS;

/** Ô tuỳ chọn: cắt khoảng trắng, rỗng → `undefined` (BE bỏ qua field vắng, không nhận chuỗi rỗng). */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, MSG.tooLong)
    .optional()
    .transform((value) => value || undefined);

/**
 * Kết quả bên vận chuyển báo lại (docs 09 §4.3, BR-02; BE `DeliveryOutcomeRequest`): giao thất bại phải có lý do,
 * lý do "Khác" phải có ghi chú.
 */
const deliveryOutcomeShape = z.object({
  outcome: z.enum(DELIVERY_OUTCOMES),
  failureReason: z.enum(ORDER_DELIVERY_FAILURE_REASONS).optional(),
  note: optionalText(L.noteMax),
  // Thời điểm giao (Instant ISO) — chỉ với "đã giao" (BE `DeliveryOutcomeRequest.deliveredAt`); vắng = lúc ghi nhận
  deliveredAt: z.string().optional(),
});
type DeliveryOutcomeBody = z.output<typeof deliveryOutcomeShape>;

export const deliveryOutcomeInputSchema = deliveryOutcomeShape
  .superRefine((value, ctx) => {
    if (value.outcome !== "DELIVERY_FAILED") return;
    if (!value.failureReason) {
      ctx.addIssue({ code: "custom", path: ["failureReason"], message: MSG.reasonRequired });
    } else if (value.failureReason === "OTHER" && !value.note) {
      ctx.addIssue({ code: "custom", path: ["note"], message: MSG.noteRequiredForOther });
    }
  })
  // BE chỉ lưu lý do / ghi chú của lần GIAO THẤT BẠI (`Shipment#recordFailed`) và thời điểm của lần ĐÃ GIAO
  // (`deliveredAt` với kết quả khác là 400); kết quả khác bỏ các trường không thuộc về nó
  .transform((value): DeliveryOutcomeBody =>
    value.outcome === "DELIVERY_FAILED"
      ? { ...value, deliveredAt: undefined }
      : {
          outcome: value.outcome,
          failureReason: undefined,
          note: undefined,
          deliveredAt: value.outcome === "DELIVERED" ? value.deliveredAt : undefined,
        },
  );
