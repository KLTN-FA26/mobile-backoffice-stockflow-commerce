import { SHIPPING_FIELD_MESSAGES as MSG, SHIPPING_LIMITS } from "@/constants";
import { FREIGHT_FIELD_MESSAGES } from "@/constants/labels-freight";

import {
  bookingInputSchema,
  cancelBookingInputSchema,
  controlledCancelInputSchema,
  deliveryOutcomeInputSchema,
  handoverInputSchema,
  overrideUnloadInputSchema,
} from "./input-schemas";

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe("handoverInputSchema (BE-2 HandoverRequest: printId + confirmedDocuments + note)", () => {
  const base = { printId: "7f1e0c3a", confirmedDocuments: ["MANIFEST", "LOADING_SHEET"] };

  it("gửi đúng printId và các khoá chứng từ đã tick; ghi chú rỗng → vắng", () => {
    expect(handoverInputSchema.parse({ ...base, note: "" })).toEqual({
      ...base,
      note: undefined,
    });
    expect(handoverInputSchema.parse({ ...base, note: " Xe tới trễ " }).note).toBe("Xe tới trễ");
  });

  it("không còn người ký, mã biên bản, 'đã ký', tên tài xế, biển số", () => {
    const parsed = handoverInputSchema.parse({
      ...base,
      carrierRepresentative: "Anh Tài",
      signed: true,
      signatureRef: "BB-1",
    });
    expect(parsed).not.toHaveProperty("carrierRepresentative");
    expect(parsed).not.toHaveProperty("signed");
    expect(parsed).not.toHaveProperty("signatureRef");
  });

  it("thiếu printId bị chặn; khoá chứng từ ≤ 80 ký tự; ghi chú ≤ 500", () => {
    expect(handoverInputSchema.safeParse({ ...base, printId: "" }).success).toBe(false);
    expect(
      handoverInputSchema.safeParse({ ...base, confirmedDocuments: ["x".repeat(81)] }).success,
    ).toBe(false);
    expect(
      handoverInputSchema.safeParse({ ...base, note: "x".repeat(SHIPPING_LIMITS.noteMax + 1) })
        .success,
    ).toBe(false);
  });
});

describe("deliveryOutcomeInputSchema", () => {
  it("giao thất bại cần lý do; 'Lý do khác' cần ghi chú (BE DeliveryOutcomeRequest)", () => {
    expect(deliveryOutcomeInputSchema.safeParse({ outcome: "DELIVERED" }).success).toBe(true);
    expect(deliveryOutcomeInputSchema.safeParse({ outcome: "RETURNED" }).success).toBe(true);
    const missingReason = deliveryOutcomeInputSchema.safeParse({ outcome: "DELIVERY_FAILED" });
    expect(firstMessage(missingReason)).toBe(MSG.reasonRequired);
    const other = deliveryOutcomeInputSchema.safeParse({
      outcome: "DELIVERY_FAILED",
      failureReason: "OTHER",
    });
    expect(firstMessage(other)).toBe(MSG.noteRequiredForOther);
    expect(
      deliveryOutcomeInputSchema.safeParse({
        outcome: "DELIVERY_FAILED",
        failureReason: "OTHER",
        note: "Khách chuyển nhà",
      }).success,
    ).toBe(true);
    expect(
      deliveryOutcomeInputSchema.safeParse({ outcome: "DELIVERY_FAILED", failureReason: "REFUSED" })
        .success,
    ).toBe(true);
    expect(deliveryOutcomeInputSchema.safeParse({ outcome: "LOST" }).success).toBe(false);
  });

  it("ghi chú / lý do chỉ giữ cho lần giao thất bại (BE không lưu ở kết quả khác)", () => {
    expect(
      deliveryOutcomeInputSchema.parse({ outcome: "DELIVERED", note: "x", failureReason: "LOST" }),
    ).toEqual({
      outcome: "DELIVERED",
      failureReason: undefined,
      note: undefined,
    });
    expect(
      deliveryOutcomeInputSchema.parse({
        outcome: "DELIVERY_FAILED",
        failureReason: "LOST",
        note: " gãy ",
      }),
    ).toMatchObject({ failureReason: "LOST", note: "gãy" });
  });
});

describe("bookingInputSchema — đặt xe không hãng (BE BookingRequest, NC-1)", () => {
  const ok = {
    vehiclePlate: "51C-123.45",
    driverName: "Lê Văn Xế",
    driverPhone: "0901234567",
    agreedPrice: "1500000",
  };

  it("biển số, tên tài xế, SĐT tài xế, giá chưa VAT bắt buộc; ghi chú tuỳ chọn; không có hãng", () => {
    expect(bookingInputSchema.parse(ok)).toEqual({
      vehiclePlate: "51C-123.45",
      driverName: "Lê Văn Xế",
      driverPhone: "0901234567",
      agreedPrice: 1_500_000,
      note: undefined,
    });
    expect(bookingInputSchema.parse({ ...ok, note: " Gọi trước 30 phút " }).note).toBe(
      "Gọi trước 30 phút",
    );
    expect(bookingInputSchema.parse({ ...ok, note: "  " }).note).toBeUndefined();
  });

  it("thiếu từng ô bắt buộc → đúng câu của ô đó", () => {
    // The form always sends strings: an empty (or blank) box is what "missing" is
    const missing = (key: keyof typeof ok) =>
      firstMessage(
        bookingInputSchema.safeParse({ ...ok, [key]: key === "agreedPrice" ? "" : "  " }),
      );
    expect(missing("vehiclePlate")).toBe(MSG.vehiclePlateRequired);
    expect(missing("driverName")).toBe(MSG.driverNameRequiredShort);
    expect(missing("driverPhone")).toBe(MSG.driverPhoneRequired);
    expect(missing("agreedPrice")).toBe(FREIGHT_FIELD_MESSAGES.agreedPriceRequired);
    expect(
      firstMessage(bookingInputSchema.safeParse({ ...ok, vehiclePlate: "   ", driverName: " " })),
    ).toBe(MSG.vehiclePlateRequired);
  });

  it("cắt khoảng trắng; giá là chuỗi chữ số → số, quá 13 chữ số bị từ chối", () => {
    expect(bookingInputSchema.parse({ ...ok, vehiclePlate: " 51C-1 " }).vehiclePlate).toBe("51C-1");
    expect(firstMessage(bookingInputSchema.safeParse({ ...ok, agreedPrice: "1".repeat(14) }))).toBe(
      FREIGHT_FIELD_MESSAGES.agreedPriceTooLarge,
    );
  });

  it("không nhận hãng, mã vận đơn (hệ thống tạo), giờ hẹn lấy hàng: trường lạ bị từ chối", () => {
    for (const extra of [
      { carrierId: "c1" },
      { waybillNo: "X-1" },
      { pickupAt: "2026-11-27T08:30" },
    ])
      expect(bookingInputSchema.safeParse({ ...ok, ...extra }).success).toBe(false);
  });

  it("giới hạn độ dài theo BE: biển số 20, tài xế 120, SĐT 32, ghi chú 500", () => {
    expect(
      bookingInputSchema.safeParse({
        ...ok,
        vehiclePlate: "A".repeat(SHIPPING_LIMITS.vehiclePlateMax + 1),
      }).success,
    ).toBe(false);
    expect(
      bookingInputSchema.safeParse({
        ...ok,
        driverName: "A".repeat(SHIPPING_LIMITS.driverNameMax + 1),
      }).success,
    ).toBe(false);
    expect(
      bookingInputSchema.safeParse({
        ...ok,
        driverPhone: "9".repeat(SHIPPING_LIMITS.driverPhoneMax + 1),
      }).success,
    ).toBe(false);
    expect(
      bookingInputSchema.safeParse({ ...ok, note: "x".repeat(SHIPPING_LIMITS.noteMax + 1) })
        .success,
    ).toBe(false);
  });
});

describe("cancelBookingInputSchema — huỷ đặt xe", () => {
  it("bắt buộc lý do (cắt khoảng trắng), tối đa 500 ký tự", () => {
    expect(firstMessage(cancelBookingInputSchema.safeParse({ reason: "   " }))).toBe(
      MSG.cancelBookingReasonRequired,
    );
    expect(cancelBookingInputSchema.parse({ reason: " Xe huỷ chuyến " }).reason).toBe(
      "Xe huỷ chuyến",
    );
    expect(
      cancelBookingInputSchema.safeParse({
        reason: "x".repeat(SHIPPING_LIMITS.cancelReasonMax + 1),
      }).success,
    ).toBe(false);
  });
});

describe("controlledCancelInputSchema / overrideUnloadInputSchema (SCRUM-474)", () => {
  it("huỷ có kiểm soát: mã lý do thuộc bốn mã BE và ghi chú bắt buộc", () => {
    expect(
      firstMessage(controlledCancelInputSchema.safeParse({ reasonCode: "KHAC", note: "  " })),
    ).toBe(MSG.controlledNoteRequired);
    expect(
      firstMessage(controlledCancelInputSchema.safeParse({ reasonCode: "LY_DO_LA", note: "x" })),
    ).toBe(MSG.controlledReasonCodeRequired);
    expect(
      firstMessage(controlledCancelInputSchema.safeParse({ note: "Xe hỏng giữa đường" })),
    ).toBe(MSG.controlledReasonCodeRequired);
    expect(controlledCancelInputSchema.parse({ reasonCode: "XE_HONG", note: " Xe hỏng " })).toEqual(
      { reasonCode: "XE_HONG", note: "Xe hỏng" },
    );
    expect(
      controlledCancelInputSchema.safeParse({
        reasonCode: "SAI_XE",
        note: "x".repeat(SHIPPING_LIMITS.cancelReasonMax + 1),
      }).success,
    ).toBe(false);
  });

  it("xác nhận dỡ không quét: ghi chú tuỳ chọn, rỗng → vắng, tối đa 500 ký tự", () => {
    expect(overrideUnloadInputSchema.parse({}).note).toBeUndefined();
    expect(overrideUnloadInputSchema.parse({ note: "  " }).note).toBeUndefined();
    expect(overrideUnloadInputSchema.parse({ note: " Nhãn rách " }).note).toBe("Nhãn rách");
    expect(
      overrideUnloadInputSchema.safeParse({ note: "x".repeat(SHIPPING_LIMITS.noteMax + 1) })
        .success,
    ).toBe(false);
  });
});
