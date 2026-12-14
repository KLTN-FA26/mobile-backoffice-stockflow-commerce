import { SHIPPING_FIELD_MESSAGES as MSG } from "@/constants";

import { deliveryOutcomeInputSchema } from "./input-schemas";

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

// P4 (11/12/2026): handover / booking / cancel-booking schemas left the app with their screens (trips are done on the web).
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
