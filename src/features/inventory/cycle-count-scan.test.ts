import { cycleCountLineFixture as line } from "./__fixtures__/cycle-count";
import { classifyCartonScan } from "./cycle-count-scan";

describe("scan classification (docs 20 §4.2 b4–b5)", () => {
  const here = "HCM-A01-1-B";
  const lines = [
    line({ lpn: "LPN-1", locationCode: here }),
    line({ lpn: "LPN-2", locationCode: "HCM-A01-1-C" }),
  ];

  it("a carton on the sheet at the scanned bin is present — whatever the case or padding", () => {
    expect(classifyCartonScan(lines, " lpn-1 ", "hcm-a01-1-b")).toMatchObject({
      kind: "present",
      line: { lpn: "LPN-1" },
    });
  });

  it("a carton on the sheet but at another bin is reported, never counted", () => {
    expect(classifyCartonScan(lines, "LPN-2", here)).toMatchObject({
      kind: "wrong-location",
      line: { lpn: "LPN-2" },
    });
  });

  it("a carton the sheet does not list is an unexpected carton at the scanned bin", () => {
    expect(classifyCartonScan(lines, "LPN-9", here)).toEqual({ kind: "unexpected" });
    // A line with no LPN (a loose line of the history) never matches a scan.
    expect(classifyCartonScan([line({ lpn: null })], "LPN-1", here)).toEqual({
      kind: "unexpected",
    });
  });
});
