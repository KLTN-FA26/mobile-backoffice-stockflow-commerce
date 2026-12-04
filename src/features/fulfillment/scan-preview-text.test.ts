import { scanPreviewLine } from "./scan-preview-text";

import type { ScanPreview } from "./carton-check-types";

const preview = (patch: Partial<ScanPreview>): ScanPreview => ({
  kind: "LPN",
  inThisContext: true,
  ...patch,
});

describe("scanPreviewLine — one line of 'Thử quét' (SPEC 04/12 §6.1)", () => {
  it("LPN of this session: green", () => {
    expect(scanPreviewLine(preview({ packageNo: 3, orderNumber: "SO-1" }))).toEqual({
      tone: "positive",
      message: "LPN · thùng C3 · đơn SO-1 · phiên này",
    });
  });

  it("latest label (a code without a version counts as the latest)", () => {
    expect(
      scanPreviewLine(
        preview({
          kind: "LABEL",
          packageNo: 3,
          scannedVersion: 2,
          currentVersion: 2,
          current: true,
        }),
      ).message,
    ).toBe("Nhãn C3-V2 · mới nhất");
    expect(
      scanPreviewLine(preview({ kind: "LABEL", packageNo: 3, currentVersion: 4 })).message,
    ).toBe("Nhãn C3-V4 · mới nhất");
  });

  it("old label: red, both versions", () => {
    expect(
      scanPreviewLine(
        preview({
          kind: "LABEL",
          packageNo: 3,
          scannedVersion: 1,
          currentVersion: 2,
          current: false,
        }),
      ),
    ).toEqual({ tone: "danger", message: "Nhãn cũ v1 · thùng C3 · mới nhất v2" });
  });

  it("removed carton, other session, unknown: red", () => {
    expect(scanPreviewLine(preview({ cartonStatus: "REMOVED", packageNo: 1 })).message).toBe(
      "LPN · thùng C1 · phiên này · Thùng đã loại",
    );
    expect(scanPreviewLine(preview({ inThisContext: false, packageNo: 1 }))).toEqual({
      tone: "danger",
      message: "LPN · thùng C1 · Không thuộc phiên này",
    });
    expect(scanPreviewLine({ kind: "UNKNOWN", inThisContext: false })).toEqual({
      tone: "danger",
      message: "Không nhận ra mã",
    });
  });
});
