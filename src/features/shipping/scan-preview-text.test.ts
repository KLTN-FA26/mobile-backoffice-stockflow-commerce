import { loadScanPreviewLine } from "./scan-preview-text";

import type { LoadScanPreview } from "./types";

const preview = (patch: Partial<LoadScanPreview>): LoadScanPreview => ({
  kind: "LABEL",
  inThisContext: true,
  ...patch,
});

describe("loadScanPreviewLine — one line of 'Thử quét' on a vehicle (SPEC 04/12 §6.2)", () => {
  it("latest label of this vehicle: green", () => {
    expect(
      loadScanPreviewLine(
        preview({ packageNo: 3, scannedVersion: 2, currentVersion: 2, orderNumber: "SO-1" }),
      ),
    ).toEqual({ tone: "positive", message: "Nhãn C3-V2 · đơn SO-1 · xe này" });
  });

  it("old label: both versions, red", () => {
    expect(
      loadScanPreviewLine(
        preview({ scannedVersion: 1, currentVersion: 2, current: false, orderNumber: "SO-1" }),
      ),
    ).toEqual({ tone: "danger", message: "Nhãn cũ v1 · đơn SO-1 · mới nhất v2 · xe này" });
  });

  it("a carton of another vehicle names that vehicle; no vehicle named → 'Không thuộc chuyến này'", () => {
    expect(
      loadScanPreviewLine(
        preview({ inThisContext: false, loadCode: "LD-F002", packageNo: 1, currentVersion: 1 }),
      ).message,
    ).toBe("Nhãn C1-V1 · Kiện xe khác (LD-F002)");
    expect(loadScanPreviewLine(preview({ inThisContext: false })).message).toBe(
      "Nhãn · Không thuộc chuyến này",
    );
  });

  it("an LPN says so; an unknown code says so", () => {
    expect(loadScanPreviewLine(preview({ kind: "LPN" })).message).toBe("Đây là LPN");
    expect(loadScanPreviewLine({ kind: "UNKNOWN", inThisContext: false }).message).toBe(
      "Không nhận ra mã",
    );
  });
});
