import { PICK_LINE_STATUS } from "@/constants";
import { PICK_SCAN_LABELS as L } from "@/constants/mobile";

import { apiPickLine, LPN_1, LPN_2, LPN_3 } from "./__fixtures__/pick-lines";
import { classifyPickScan, nextBin, openLinesAt, pickScanRefusal, withDone } from "./pick-scan";

import type { PickLine } from "./types";

const A1 = "HN-A01-01-01-A";
const A2 = "HN-A01-01-02-A";
const B1 = "HN-A02-02-01-B";

const line = (overrides: Partial<PickLine>): PickLine => {
  const { status: _api, ...dto } = apiPickLine();
  return { ...dto, status: PICK_LINE_STATUS.OPEN, ...overrides };
};
// Two cartons at A1, one at A2, one at B1
const LINES: PickLine[] = [
  line({ lineId: "l1", sequenceNo: 1, locationCode: A1, lpn: LPN_1 }),
  line({ lineId: "l2", sequenceNo: 2, locationCode: A1, lpn: LPN_2, sku: "TEE-BLK-S" }),
  line({ lineId: "l3", sequenceNo: 3, locationCode: A2, lpn: "LPN0000000004", sku: "MUG" }),
  line({ lineId: "l4", sequenceNo: 4, locationCode: B1, lpn: LPN_3, sku: "CAP" }),
];

describe("classifyPickScan", () => {
  it("makes a scanned bin current and counts its open cartons", () => {
    expect(classifyPickScan(A1, LINES, null)).toEqual({
      kind: "bin",
      locationCode: A1,
      remaining: 2,
    });
  });

  it("takes the bin in any case and with spaces, as the BE compares", () => {
    expect(classifyPickScan(` ${A1.toLowerCase()} `, LINES, null)).toMatchObject({ kind: "bin" });
  });

  it("confirms a carton of the current bin at once", () => {
    const result = classifyPickScan(LPN_1, LINES, A1);
    expect(result).toMatchObject({ kind: "confirm", locationCode: A1 });
    expect(result.kind === "confirm" && result.line.lineId).toBe("l1");
  });

  it("takes the cartons of a bin in any order, not only the next line", () => {
    const second = classifyPickScan(LPN_2, LINES, A1);
    expect(second.kind === "confirm" && second.line.lineId).toBe("l2");
    const first = classifyPickScan(LPN_1, LINES, A1);
    expect(first.kind === "confirm" && first.line.lineId).toBe("l1");
  });

  it("refuses a carton of another bin, naming that bin", () => {
    const result = classifyPickScan(LPN_3, LINES, A1);
    expect(result).toEqual({ kind: "wrongBin", locationCode: B1 });
    expect(pickScanRefusal(result)).toBe(L.wrongBin(B1));
  });

  it("asks for a bin before any carton", () => {
    const result = classifyPickScan(LPN_1, LINES, null);
    expect(result).toEqual({ kind: "needBin" });
    expect(pickScanRefusal(result)).toBe(L.needBin);
  });

  it("checks cartons against the bin scanned last, after switching bins", () => {
    expect(classifyPickScan(LPN_3, LINES, A1).kind).toBe("wrongBin");
    expect(classifyPickScan(B1, LINES, A1)).toMatchObject({ kind: "bin", locationCode: B1 });
    expect(classifyPickScan(LPN_3, LINES, B1).kind).toBe("confirm");
    expect(classifyPickScan(LPN_1, LINES, B1).kind).toBe("wrongBin");
  });

  it("says a carton already picked, and a bin with nothing left", () => {
    const picked = LINES.map((l) =>
      l.lineId === "l1" ? { ...l, status: PICK_LINE_STATUS.PICKED } : l,
    );
    expect(classifyPickScan(LPN_1, picked, A1)).toEqual({ kind: "alreadyPicked" });
    expect(pickScanRefusal({ kind: "alreadyPicked" })).toBe(L.alreadyPicked);
    const allPicked = LINES.map((l) => ({ ...l, status: PICK_LINE_STATUS.PICKED }));
    expect(classifyPickScan(A2, allPicked, null)).toEqual({ kind: "binDone", locationCode: A2 });
  });

  it("refuses a code that is not in the task", () => {
    const result = classifyPickScan("NOT-IN-TASK", LINES, A1);
    expect(result).toEqual({ kind: "unknown" });
    expect(pickScanRefusal(result)).toBe(L.unknown);
  });

  it("treats a line confirmed a moment ago as picked (a duplicate scan sends nothing)", () => {
    const view = withDone(LINES, new Set(["l1"]));
    expect(classifyPickScan(LPN_1, view, A1)).toEqual({ kind: "alreadyPicked" });
    expect(openLinesAt(view, A1).map((l) => l.lineId)).toEqual(["l2"]);
  });
});

describe("nextBin", () => {
  it("offers the next bin that still has open cartons, in walking order", () => {
    expect(nextBin(LINES, A1)).toBe(A2);
    expect(nextBin(LINES, null)).toBe(A1);
  });

  it("skips bins with nothing left", () => {
    const view = withDone(LINES, new Set(["l3"]));
    expect(nextBin(view, A1)).toBe(B1);
  });

  it("follows the BE route when it has the bins, the rest after in walking order", () => {
    const route = [{ locationCode: B1 }, { locationCode: A1 }];
    expect(nextBin(LINES, A1, route)).toBe(B1);
    expect(nextBin(LINES, null, [{ locationCode: A2 }])).toBe(A2);
  });

  it("is undefined when every other bin is done", () => {
    const view = withDone(LINES, new Set(["l3", "l4"]));
    expect(nextBin(view, A1)).toBeUndefined();
  });
});
