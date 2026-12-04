/**
 * Shipping — Input schemas (quét kiện, đặt xe, bàn giao, huỷ đặt xe, kết quả giao). Giới hạn độ dài theo
 * BE `LoadScanRequest` / `BookingRequest` / `HandoverRequest` / `CancelLoadRequest` /
 * `DeliveryOutcomeRequest`. Backend phải re-check mọi rule dưới đây.
 */

import { z } from "zod";

import {
  DELIVERY_OUTCOMES,
  UNLOAD_REASON_CODES,
  ORDER_DELIVERY_FAILURE_REASONS,
  SHIPPING_FIELD_MESSAGES as MSG,
  SHIPPING_LIMITS,
} from "@/constants";
import { FREIGHT_FIELD_MESSAGES as FREIGHT_MSG } from "@/constants/labels-freight";

const L = SHIPPING_LIMITS;
/** BE `BookingRequest.agreedPrice` `@Digits(integer = 13)`: tối đa 13 chữ số (web `FREIGHT_PRICE_MAX_DIGITS`). */
const FREIGHT_PRICE_MAX_DIGITS = 13;
/** BE `HandoverRequest.confirmedDocuments[]` `@Size(max = 80)` (BE-2). */
const DOCUMENT_KEY_MAX = 80;

/** Ô tuỳ chọn: cắt khoảng trắng, rỗng → `undefined` (BE bỏ qua field vắng, không nhận chuỗi rỗng). */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, MSG.tooLong)
    .optional()
    .transform((value) => value || undefined);

/**
 * Xác nhận bàn giao (BE-2, 04/12/2026; XUAT4-TICK, docs 09 §4.2 bước 8): kho đã in bộ chứng từ và tick đủ từng chứng từ của lần
 * in đó — chữ ký ở trên giấy nên không còn người ký, mã biên bản, "đã ký". Không tick đủ thì chặn sớm ở form (BE 409
 * `LOAD_DOCUMENTS_NOT_CONFIRMED`); đúng lần in nào do BE quyết (`LOAD_DOCUMENTS_NOT_PRINTED` / `LOAD_DOCUMENTS_OUTDATED`).
 */
export const handoverInputSchema = z.object({
  printId: z.string().min(1),
  confirmedDocuments: z.array(z.string().min(1).max(DOCUMENT_KEY_MAX)),
  note: optionalText(L.noteMax),
});

/**
 * Ghi nhận đặt xe của một xe trong kế hoạch (BE `BookingRequest`, docs 09 §4.2 bước 6; NC-1, 04/12/2026): kho đặt xe ngoài hệ thống rồi
 * khai báo tay — KHÔNG có hãng. Biển số, tên tài xế, điện thoại tài xế và giá đã thoả thuận CHƯA VAT bắt buộc (VC-11, Q8: số VND nguyên
 * ≥ 0, ≤ 13 chữ số); ghi chú tuỳ chọn. Mã vận đơn không nằm trong form: hệ thống tạo khi đặt xe, không ai nhập. Đặt lại khi còn
 * VEHICLE_BOOKED = thay thông tin cũ (mã vận đơn giữ nguyên). Backend phải re-check mọi rule dưới đây.
 */
export const bookingInputSchema = z
  .object({
    vehiclePlate: z
      .string()
      .trim()
      .min(1, MSG.vehiclePlateRequired)
      .max(L.vehiclePlateMax, MSG.tooLong),
    driverName: z
      .string()
      .trim()
      .min(1, MSG.driverNameRequiredShort)
      .max(L.driverNameMax, MSG.tooLong),
    driverPhone: z
      .string()
      .trim()
      .min(1, MSG.driverPhoneRequired)
      .max(L.driverPhoneMax, MSG.tooLong),
    // Chuỗi chữ số của `MoneyInput`; rỗng → vắng → báo bắt buộc bên dưới
    agreedPrice: z
      .string()
      .max(FREIGHT_PRICE_MAX_DIGITS, FREIGHT_MSG.agreedPriceTooLarge)
      .optional()
      .transform((value) => (value ? Number(value) : undefined)),
    note: optionalText(L.noteMax),
  })
  .strict()
  // VC-11 / Q8: giá đặt xe là giá kho nhập — thiếu thì BE 400 VALIDATION_FAILED `agreedPrice`
  .superRefine((value, ctx) => {
    if (value.agreedPrice === undefined)
      ctx.addIssue({
        code: "custom",
        path: ["agreedPrice"],
        message: FREIGHT_MSG.agreedPriceRequired,
      });
  });

/**
 * Nhập tài xế của một chuyến (BE `DriverRequest`, WF4-DRIVER; docs 09 §4.2 bước 6 và 8): tên bắt buộc (BE 400 nếu trống,
 * tối đa 120), SĐT tuỳ chọn (tối đa 32) — vắng thì BE giữ SĐT đang có. Không đụng tới mã vận đơn.
 */
export const driverInputSchema = z.object({
  driverName: z
    .string()
    .trim()
    .min(1, MSG.driverNameRequiredShort)
    .max(L.driverNameMax, MSG.tooLong),
  driverPhone: optionalText(L.driverPhoneMax),
});

/** Đặt xe không thành trước khi xếp hàng (BE `CancelLoadRequest`): bắt buộc nêu lý do. */
export const cancelBookingInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, MSG.cancelBookingReasonRequired)
    .max(L.cancelReasonMax, MSG.tooLong),
});

/**
 * Huỷ có kiểm soát một xe đang xếp hàng (BE `ControlledCancelRequest`, SCRUM-474 UNLOAD-DESIGN điểm 7): một trong bốn mã
 * lý do và ghi chú bắt buộc (≤ 500 ký tự).
 */
export const controlledCancelInputSchema = z.object({
  reasonCode: z.enum(UNLOAD_REASON_CODES, { error: MSG.controlledReasonCodeRequired }),
  note: z.string().trim().min(1, MSG.controlledNoteRequired).max(L.cancelReasonMax, MSG.tooLong),
});

/** Xác nhận dỡ kiện không quét (BE `UnloadOverrideRequest`): ghi chú tuỳ chọn, ≤ 500 ký tự. */
export const overrideUnloadInputSchema = z.object({
  note: optionalText(L.noteMax),
});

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
