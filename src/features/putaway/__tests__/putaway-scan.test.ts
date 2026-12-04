import { EMPTY_HELD, classifyPutawayCode, holdCode, nextPutawayCode } from "../putaway-scan";

describe("classifyPutawayCode", () => {
  it("takes the LPN of a known carton, whatever its shape or case", () => {
    expect(classifyPutawayCode("lpn-1", ["LPN-1"])).toBe("lpn");
    expect(classifyPutawayCode(" OLD-77 ", ["OLD-77"])).toBe("lpn");
    expect(classifyPutawayCode("old-77", [null, undefined, "OLD-77"])).toBe("lpn");
  });

  it("takes any LPN-shaped code as an LPN, so the BE can refuse a wrong carton", () => {
    expect(classifyPutawayCode("LPN-20261204-000007", [])).toBe("lpn");
    expect(classifyPutawayCode("lpn-x", ["LPN-1"])).toBe("lpn");
  });

  it("takes every other code as a bin", () => {
    expect(classifyPutawayCode("A-01-02", ["LPN-1"])).toBe("location");
    expect(classifyPutawayCode("HCM-OVERFLOW", [])).toBe("location");
  });

  it("does not know a blank code", () => {
    expect(classifyPutawayCode("   ", ["LPN-1"])).toBe("unknown");
  });
});

describe("held codes", () => {
  it("asks for the missing code, then sends", () => {
    expect(nextPutawayCode(EMPTY_HELD)).toBe("lpn");
    expect(nextPutawayCode({ lpn: "", locationCode: "A-01" })).toBe("lpn");
    expect(nextPutawayCode({ lpn: "LPN-1", locationCode: "" })).toBe("location");
    expect(nextPutawayCode({ lpn: "LPN-1", locationCode: "A-01" })).toBe("send");
  });

  it("an LPN replaces the LPN and any other code replaces the bin", () => {
    const held = { lpn: "LPN-1", locationCode: "A-01" };
    expect(holdCode(held, "lpn", "LPN-2")).toEqual({ lpn: "LPN-2", locationCode: "A-01" });
    expect(holdCode(held, "location", "B-02")).toEqual({ lpn: "LPN-1", locationCode: "B-02" });
  });
});
