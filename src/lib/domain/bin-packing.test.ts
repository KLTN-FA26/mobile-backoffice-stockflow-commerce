import { BIN_PACKING_FIXTURE } from "@/test/bin-packing";

import { beBinPackingSchema, binPackingFits, binSizeMm } from "./bin-packing";

describe("beBinPackingSchema (BE BinPackingResponse)", () => {
  it("parses the response shape", () => {
    const packing = beBinPackingSchema.parse(BIN_PACKING_FIXTURE);
    expect(packing.placed).toHaveLength(2);
    expect(packing.left[0].reason).toBe("NO_SPACE");
  });

  it("reads a legacy bin without a height and a bin read alone without refusal", () => {
    const packing = beBinPackingSchema.parse({
      ...BIN_PACKING_FIXTURE,
      heightM: undefined,
      refusal: undefined,
      fits: true,
    });
    expect(binSizeMm(packing)).toEqual({ widthMm: 1200, lengthMm: 800, heightMm: null });
    expect(binPackingFits(packing)).toBe(true);
  });

  it("rejects an unknown kind", () => {
    expect(() =>
      beBinPackingSchema.parse({
        ...BIN_PACKING_FIXTURE,
        left: [{ lpn: "X", kind: "OTHER", reason: "NO_SPACE" }],
      }),
    ).toThrow();
  });
});

describe("binPackingFits — 05 BR-03 (2026-12-04): lọt = xếp được và không bị từ chối", () => {
  it("a refusal (weight) fails even when every carton was placed", () => {
    const packing = beBinPackingSchema.parse({ ...BIN_PACKING_FIXTURE, fits: true, left: [] });
    expect(binPackingFits(packing)).toBe(false);
  });

  it("an undrawable bin limits nothing and has no size", () => {
    const packing = beBinPackingSchema.parse({
      locationCode: "X",
      drawable: false,
      fits: true,
      placed: [],
      left: [],
    });
    expect(binPackingFits(packing)).toBe(true);
    expect(binSizeMm(packing)).toBeNull();
  });
});

// Mobile addition (jest.config.js: >= 90% branches per file in lib/domain): a bin without a height has no height limit.
describe("binSizeMm — no height", () => {
  it("returns the width and length in mm and a null height", () => {
    const packing = beBinPackingSchema.parse({
      locationCode: "X",
      drawable: true,
      widthM: 1.2,
      lengthM: 0.8,
      fits: true,
      placed: [],
      left: [],
    });
    expect(binSizeMm(packing)).toEqual({ widthMm: 1200, lengthMm: 800, heightMm: null });
  });

  it("has no size when the length is missing", () => {
    const packing = beBinPackingSchema.parse({
      locationCode: "X",
      drawable: true,
      widthM: 1.2,
      fits: true,
      placed: [],
      left: [],
    });
    expect(binSizeMm(packing)).toBeNull();
  });

  it("rounds the size of a drawable bin to mm, height included", () => {
    const packing = beBinPackingSchema.parse(BIN_PACKING_FIXTURE);
    expect(binSizeMm(packing)).toEqual({ widthMm: 1200, lengthMm: 800, heightMm: 900 });
  });
});
