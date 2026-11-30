import { LAYOUT } from "./__fixtures__/layout";
import { locateCode } from "./focus";

describe("locateCode — the place on the map for a location code (mobile 'Xem trên bản đồ')", () => {
  it("finds a shelf bin, with its level", () => {
    expect(locateCode(LAYOUT, "HCM-A01-2-A")).toEqual({
      placeId: "shelf-a01",
      placeCode: "A01",
      bin: "HCM-A01-2-A",
      levelIndex: 2,
    });
  });

  it("matches whatever case the scanner typed, around spaces", () => {
    expect(locateCode(LAYOUT, "  hcm-a01-2-a ")?.bin).toBe("HCM-A01-2-A");
  });

  it("finds a storage area by its location code", () => {
    expect(locateCode(LAYOUT, "HCM-RCV01")).toEqual({
      placeId: "area-rcv",
      placeCode: "RCV01",
      bin: null,
      levelIndex: null,
    });
  });

  it("is null for a code this warehouse's map does not have", () => {
    expect(locateCode(LAYOUT, "HNI-A01-1-A")).toBeNull();
    expect(locateCode(LAYOUT, "")).toBeNull();
  });
});
