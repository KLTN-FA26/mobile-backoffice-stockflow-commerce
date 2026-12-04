import { HANDOVER_PACK_LABELS as H } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";

import { isStaleLoadError, shippingErrorMessage } from "./errors";
import { packErrorMessage, reprintBlockerLine } from "./pack-errors";

const err = (code: string, status = 409) => new ApiError(status, code, "en");

describe("packErrorMessage — BE-2 refusals of the handover, said 'on the web' (MOB-LINK)", () => {
  it("pack not printed / out of date / not ticked / missing driver, plate, waybill / reprint", () => {
    expect(packErrorMessage(err("LOAD_DOCUMENTS_NOT_PRINTED"))).toBe(H.notPrinted);
    expect(packErrorMessage(err("LOAD_DOCUMENTS_OUTDATED"))).toBe(H.outdated);
    expect(packErrorMessage(err("LOAD_DOCUMENTS_NOT_CONFIRMED"))).toBe(H.errors.notConfirmed);
    expect(packErrorMessage(err("LOAD_PLATE_MISSING"))).toBe(H.missing.PLATE);
    expect(packErrorMessage(err("LOAD_DRIVER_MISSING"))).toBe(H.missing.DRIVER);
    expect(packErrorMessage(err("LOAD_WAYBILL_MISSING"))).toBe(H.missing.WAYBILL);
    expect(packErrorMessage(err("LABEL_REPRINT_NEEDED"))).toBe(H.missing.REPRINT);
  });

  it("another code or a non-API error → undefined (the web table goes on)", () => {
    expect(packErrorMessage(err("OPTIMISTIC_LOCK"))).toBeUndefined();
    expect(packErrorMessage(new Error("x"))).toBeUndefined();
  });

  it("shippingErrorMessage uses it first; a pack refusal makes the load reload", () => {
    expect(shippingErrorMessage(err("LOAD_DOCUMENTS_OUTDATED"))).toBe(H.outdated);
    expect(isStaleLoadError(err("LOAD_DOCUMENTS_OUTDATED"))).toBe(true);
    expect(isStaleLoadError(err("LOAD_DOCUMENTS_NOT_PRINTED"))).toBe(true);
  });

  it("no sentence tells the user to print here or links anywhere", () => {
    for (const text of [H.notPrinted, H.outdated, H.errors.notConfirmed]) {
      expect(text).not.toMatch(/http|bấm in|tải/i);
    }
    expect(H.notPrinted).toBe("In bộ chứng từ trên web trước");
    expect(H.outdated).toBe("Chuyến đã đổi — in lại trên web");
  });

  it("reprint line: how many cartons and the first codes", () => {
    expect(reprintBlockerLine(2, ["A", "B"], 0)).toBe("Còn 2 thùng cần in lại nhãn: A, B");
    expect(reprintBlockerLine(8, ["A", "B", "C", "D", "E"], 3)).toBe(
      "Còn 8 thùng cần in lại nhãn: A, B, C, D, E và 3 thùng khác",
    );
  });
});
