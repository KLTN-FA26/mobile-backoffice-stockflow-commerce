import { CARTON_PAIR_LABELS as P } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";

import { shippingErrorMessage } from "./errors";
import { labelScanErrorMessage } from "./label-errors";

const refusal = (code: string, details?: Record<string, unknown>) =>
  new ApiError(409, code, "x", undefined, undefined, undefined, undefined, details);

describe("labelScanErrorMessage — SPEC-0212 §1.2", () => {
  it("names the scanned and the current version of an old label, when the BE sends the current one", () => {
    const error = refusal("LABEL_VOIDED", { currentVersion: 3 });
    expect(labelScanErrorMessage(error, "SO-1-C1-V1")).toBe(P.errors.LABEL_VOIDED(1, 3));
    expect(labelScanErrorMessage(refusal("LABEL_VOIDED"), "SO-1-C1-V1")).toBe(
      P.errors.LABEL_VOIDED(),
    );
  });

  it("lists the reprinted labels still to scan on the truck", () => {
    const error = refusal("HANDOVER_LABEL_RESCAN_NEEDED", { labelCodes: ["A-C1-V2", "A-C2-V3"] });
    expect(shippingErrorMessage(error)).toBe(
      P.errors.HANDOVER_LABEL_RESCAN_NEEDED(2, "A-C1-V2, A-C2-V3"),
    );
    expect(shippingErrorMessage(refusal("HANDOVER_LABEL_RESCAN_NEEDED"))).toBe(
      P.errors.HANDOVER_LABEL_RESCAN_NEEDED(),
    );
  });

  it("answers the fixed sentences and leaves other codes to the web table", () => {
    expect(shippingErrorMessage(refusal("LABEL_REPRINT_NEEDED"))).toBe(
      P.errors.LABEL_REPRINT_NEEDED,
    );
    expect(shippingErrorMessage(refusal("LABEL_CARTON_REMOVED"))).toBe(
      P.errors.LABEL_CARTON_REMOVED,
    );
    expect(labelScanErrorMessage(refusal("LOAD_NOT_FOUND"))).toBeUndefined();
    expect(labelScanErrorMessage(new Error("x"))).toBeUndefined();
  });
});
