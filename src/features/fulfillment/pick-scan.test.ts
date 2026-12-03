import { PICK_LINE_STATUS } from "@/constants";

import { LPN_1, LPN_2, LPN_3, apiPickLine } from "./__fixtures__/pick-lines";
import { classifyPickScan, nextBin, openLinesAt, withDone } from "./pick-scan";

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

describe("classifyPickScan (LPN only, PICK-LPN-0303)", () => {
  it("confirms the line of a scanned LPN at once, with that line's own location", () => {
    const result = classifyPickScan(LPN_1, LINES);
    expect(result).toMatchObject({ kind: "confirm", locationCode: A1 });
    expect(result.kind === "confirm" && result.line.lineId).toBe("l1");
  });

  it("takes any open line of the task in any order, in any bin, with no bin scan", () => {
    for (const [lpn, lineId, location] of [
      [LPN_3, "l4", B1],
      [LPN_2, "l2", A1],
      ["LPN0000000004", "l3", A2],
    ] as const) {
      const result = classifyPickScan(lpn, LINES);
      expect(result.kind === "confirm" && result.line.lineId).toBe(lineId);
      expect(result.kind === "confirm" && result.locationCode).toBe(location);
    }
  });

  it("takes the LPN in any case and with spaces, as the BE compares", () => {
    expect(classifyPickScan(` ${LPN_1.toLowerCase()} `, LINES).kind).toBe("confirm");
  });

  // Scanning again a carton that already left its bin is a successful scan, never a refusal
  it.each([PICK_LINE_STATUS.PICKED, PICK_LINE_STATUS.STAGED, PICK_LINE_STATUS.PUT_BACK])(
    "reads a carton already %s as a quiet success, with its LPN",
    (status) => {
      const taken = LINES.map((l) => (l.lineId === "l1" ? { ...l, status } : l));
      expect(classifyPickScan(LPN_1, taken)).toEqual({ kind: "alreadyPicked", lpn: LPN_1 });
    },
  );

  it("never reads a Short or Cancelled line as picked", () => {
    for (const status of [PICK_LINE_STATUS.SHORT, PICK_LINE_STATUS.CANCELLED]) {
      const other = LINES.map((l) => (l.lineId === "l1" ? { ...l, status } : l));
      expect(classifyPickScan(LPN_1, other)).toEqual({ kind: "unknown" });
    }
  });

  it("refuses a code that is not in the task, a bin code included", () => {
    for (const code of ["NOT-IN-TASK", A1]) {
      expect(classifyPickScan(code, LINES)).toEqual({ kind: "unknown" });
    }
  });

  it("treats a line confirmed a moment ago as picked (a duplicate scan sends nothing)", () => {
    const view = withDone(LINES, new Set(["l1"]));
    expect(classifyPickScan(LPN_1, view)).toEqual({ kind: "alreadyPicked", lpn: LPN_1 });
    expect(openLinesAt(view, A1).map((l) => l.lineId)).toEqual(["l2"]);
  });
});

describe("nextBin", () => {
  it("is the first bin with open cartons, in walking order", () => {
    expect(nextBin(LINES)).toBe(A1);
  });

  it("moves on once a bin has nothing left", () => {
    expect(nextBin(withDone(LINES, new Set(["l1", "l2"])))).toBe(A2);
    expect(nextBin(withDone(LINES, new Set(["l1", "l2", "l3"])))).toBe(B1);
  });

  it("follows the BE route when it has the bins, the rest after in walking order", () => {
    expect(nextBin(LINES, [{ locationCode: B1 }, { locationCode: A1 }])).toBe(B1);
    expect(nextBin(LINES, [{ locationCode: A2 }])).toBe(A2);
  });

  it("is undefined when nothing is open", () => {
    expect(nextBin(withDone(LINES, new Set(["l1", "l2", "l3", "l4"])))).toBeUndefined();
  });
});
