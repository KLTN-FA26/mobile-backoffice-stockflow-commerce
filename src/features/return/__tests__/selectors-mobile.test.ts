/**
 * Cases the web covers through its component tests, written here so the pure selectors keep the
 * 90/90 coverage gate on mobile (testing.md). Expectations follow web `selectors.ts` line by line.
 */
import {
  RETURN_DISCREPANCY_KIND_LABELS,
  RETURN_DISCREPANCY_KIND_UNKNOWN,
  RETURN_HISTORY_REASON_LABELS as H,
  RETURN_LABELS,
  RETURN_RECEIPT_LABELS,
  RETURN_REFUSAL_REASON_LABELS,
} from "@/constants/labels-return";
import { RETURN_LIMITS } from "@/constants/returns";

import { formatMoney } from "@/lib/format";

import {
  discrepancyKindLabel,
  evidenceFileProblem,
  hasGoodsBack,
  historyReasonText,
  loosePhotoProblem,
  returnWindowEnd,
  windowClosed,
} from "../selectors";

const MB = 1024 * 1024;

describe("return selectors — cases covered by web component tests", () => {
  it("goods are back once a receipt or a parcel exists", () => {
    expect(hasGoodsBack(null)).toBe(false);
    expect(hasGoodsBack(undefined)).toBe(false);
  });

  it("evidence photos: JPEG / PNG / WebP up to the BE limit", () => {
    expect(evidenceFileProblem({ type: "image/gif", size: MB })).toBe(
      RETURN_LABELS.detail.photoWrongType,
    );
    expect(evidenceFileProblem({ type: "image/png", size: 0 })).toBe(
      RETURN_LABELS.detail.photoTooLarge,
    );
    expect(
      evidenceFileProblem({ type: "image/png", size: RETURN_LIMITS.evidenceMaxBytes + 1 }),
    ).toBe(RETURN_LABELS.detail.photoTooLarge);
    expect(evidenceFileProblem({ type: "image/webp", size: MB })).toBeNull();
  });

  it("loose-item photos: required, JPEG / PNG, up to the BE limit", () => {
    const D = RETURN_RECEIPT_LABELS.detail.loose;
    expect(loosePhotoProblem(null)).toBe(D.photoRequired);
    expect(loosePhotoProblem({ type: "image/webp", size: MB })).toBe(D.photoWrongType);
    expect(
      loosePhotoProblem({ type: "image/jpeg", size: RETURN_LIMITS.loosePhotoMaxBytes + 1 }),
    ).toBe(D.photoTooLarge);
    expect(loosePhotoProblem({ type: "image/jpeg", size: MB })).toBeNull();
  });

  // BR-RMA-001: the window closes at 00:00 Vietnam time of day `days + 1` after delivery.
  it("the return window ends at midnight Vietnam time, days + 1 after delivery", () => {
    // 2026-10-01 20:00 UTC is 2026-10-02 03:00 in Vietnam: the window counts from the 2nd.
    const end = returnWindowEnd("2026-10-01T20:00:00Z", 7);
    expect(end.toISOString()).toBe("2026-10-09T17:00:00.000Z");
    expect(windowClosed("2026-10-01T20:00:00Z", 7, new Date("2026-10-09T16:59:59Z"))).toBe(false);
    expect(windowClosed("2026-10-01T20:00:00Z", 7, end)).toBe(true);
    expect(windowClosed(null, 7, end)).toBe(false);
  });

  it("names a discrepancy kind, and an unknown one as a plain discrepancy", () => {
    expect(discrepancyKindLabel("SHORT")).toBe(RETURN_DISCREPANCY_KIND_LABELS.SHORT);
    expect(discrepancyKindLabel("NEW_KIND")).toBe(RETURN_DISCREPANCY_KIND_UNKNOWN);
  });

  describe("history reasons in Vietnamese", () => {
    it("bare codes", () => {
      expect(historyReasonText("APPROVED")).toBe(H.APPROVED);
      expect(historyReasonText("APPROVED extra")).toBe("APPROVED extra");
      expect(historyReasonText("RESOLVED_NOTHING_USABLE")).toBe(H.RESOLVED_NOTHING_USABLE);
    });

    it("codes with a receipt number", () => {
      expect(historyReasonText("RECEIVED GR-1")).toBe(H.RECEIVED("GR-1"));
      expect(historyReasonText("RECEIVED_WITH_DISCREPANCY GR-2")).toBe(
        H.RECEIVED_WITH_DISCREPANCY("GR-2"),
      );
      expect(historyReasonText("RECEIVED")).toBe("RECEIVED");
    });

    it("codes with a free note", () => {
      expect(historyReasonText("GOODS_COMPLETE")).toBe(H.GOODS_COMPLETE);
      expect(historyReasonText("REFUND_SENT_BACK: thiếu chứng từ")).toBe(
        `${H.REFUND_SENT_BACK}: thiếu chứng từ`,
      );
    });

    it("proposals and resolutions with amounts and refusal reasons", () => {
      expect(historyReasonText("REFUND_PROPOSED 120000.00 VND")).toBe(
        H.REFUND_PROPOSED(formatMoney(120000, "VND")),
      );
      expect(historyReasonText("REFUND_PROPOSED 0 VND NOTHING_PAID REFUSED NOT_DEFECTIVE")).toBe(
        [
          H.REFUND_PROPOSED(formatMoney(0, "VND")),
          H.NOTHING_PAID,
          H.REFUSED(RETURN_REFUSAL_REASON_LABELS.NOT_DEFECTIVE),
        ].join(", "),
      );
      expect(historyReasonText("RESOLVED_REFUND abc VND")).toBe(H.RESOLVED_REFUND("abc VND"));
      expect(historyReasonText("RESOLVED_REFUSED OUT_OF_POLICY")).toBe(
        H.RESOLVED_REFUSED(RETURN_REFUSAL_REASON_LABELS.OUT_OF_POLICY),
      );
      expect(historyReasonText("RESOLVED_REFUSED khách tự gõ")).toBe(H.RESOLVED_REFUSED("khách"));
    });

    it("falls back to VND without a currency, and to nothing without a refusal code", () => {
      expect(historyReasonText("REFUND_PROPOSED 5000")).toBe(
        H.REFUND_PROPOSED(formatMoney(5000, "VND")),
      );
      expect(historyReasonText("RESOLVED_REFUSED")).toBe(H.RESOLVED_REFUSED(""));
    });

    it("keeps an unknown code as it came", () => {
      expect(historyReasonText("SOMETHING_NEW 1")).toBe("SOMETHING_NEW 1");
    });
  });
});
