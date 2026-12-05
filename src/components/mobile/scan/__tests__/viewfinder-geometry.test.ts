import { pickAimedCode, scanCentre } from "../viewfinder-geometry";

import type { Point, Rect, ScanCandidate, Size } from "../viewfinder-geometry";

// A 400x800 picture; the 280x180 window centred in it: x 60..340, y 310..490 (centre 200, 400).
const FRAME: Size = { width: 400, height: 800 };
const WINDOW: Rect = { x: 60, y: 310, width: 280, height: 180 };

/** Four corners of an axis-aligned code of the given size around a centre, in ML Kit's order. */
function corners(cx: number, cy: number, w = 60, h = 20) {
  return [
    { x: cx - w / 2, y: cy - h / 2 },
    { x: cx + w / 2, y: cy - h / 2 },
    { x: cx + w / 2, y: cy + h / 2 },
    { x: cx - w / 2, y: cy + h / 2 },
  ];
}

const code = (data: string, cx: number, cy: number, w?: number, h?: number): ScanCandidate => ({
  data,
  cornerPoints: corners(cx, cy, w, h),
});
const at = (data: string, ...cornerPoints: Point[]): ScanCandidate => ({ data, cornerPoints });
const pick = (
  candidates: ScanCandidate[],
  window: Rect | null = WINDOW,
  frame: Size | null = FRAME,
) => pickAimedCode(candidates, window, frame);

describe("scanCentre", () => {
  it("is the mean of the corner points, whatever order the platform lists them in", () => {
    const iosOrder = [
      corners(200, 400)[3],
      corners(200, 400)[2],
      corners(200, 400)[0],
      corners(200, 400)[1],
    ];
    expect(scanCentre({ cornerPoints: iosOrder })).toEqual({ x: 200, y: 400 });
  });

  it("follows a tilted code by its corners", () => {
    const tilted = [
      { x: 100, y: 100 },
      { x: 140, y: 120 },
      { x: 120, y: 160 },
      { x: 80, y: 140 },
    ];
    expect(scanCentre({ cornerPoints: tilted })).toEqual({ x: 110, y: 130 });
  });

  it("falls back to the bounds' centre when there are no corner points", () => {
    const bounds = { origin: { x: 10, y: 20 }, size: { width: 100, height: 40 } };
    expect(scanCentre({ cornerPoints: [], bounds })).toEqual({ x: 60, y: 40 });
    expect(scanCentre({ bounds })).toEqual({ x: 60, y: 40 });
  });

  it("has no centre without usable geometry", () => {
    expect(scanCentre({})).toBeNull();
    expect(scanCentre({ cornerPoints: [], bounds: {} })).toBeNull();
    // the empty rectangle expo documents, and the all-zero result of a path without geometry
    const empty = { origin: { x: 0, y: 0 }, size: { width: 0, height: 0 } };
    expect(scanCentre({ cornerPoints: [], bounds: empty })).toBeNull();
    expect(scanCentre({ cornerPoints: [{ x: 0, y: 0 }], bounds: empty })).toBeNull();
    expect(scanCentre({ cornerPoints: [{ x: Number.NaN, y: 3 }] })).toBeNull();
  });
});

describe("pickAimedCode — one frame, several codes", () => {
  it("takes the code nearest the window's centre, whatever order the camera lists them in", () => {
    // a pick sheet row: QR and Code 128 of the same LPN, the next row's codes 70 points lower, all inside the window
    const frame = [
      code("LPN-ROW-2", 200, 470),
      code("LPN-ROW-1", 210, 405),
      code("LPN-ROW-0", 200, 330),
    ];
    expect(pick(frame)).toBe("LPN-ROW-1");
    expect(pick([...frame].reverse())).toBe("LPN-ROW-1");
  });

  it("prefers a code in the window over the camera's first code outside it", () => {
    expect(pick([code("BIN-NEIGHBOUR", 200, 200), code("LPN-AIMED", 200, 400)])).toBe("LPN-AIMED");
  });

  it("reads nothing when every code is outside the window: above, below, left and right", () => {
    const outside = [
      code("ABOVE", 200, 200),
      code("BELOW", 200, 600),
      code("LEFT", 30, 400),
      code("RIGHT", 370, 400),
    ];
    expect(pick(outside)).toBeNull();
  });

  it("judges by the centre, not by the corners: a wide code leaning out is still taken", () => {
    expect(pick([code("LEANING", 70, 400, 120, 20)])).toBe("LEANING");
    expect(pick([code("OUT", 40, 400, 120, 20)])).toBeNull();
  });

  it("counts the window's edges as inside", () => {
    expect(pick([at("TOP-LEFT", { x: 60, y: 310 })])).toBe("TOP-LEFT");
    expect(pick([at("BOTTOM-RIGHT", { x: 340, y: 490 })])).toBe("BOTTOM-RIGHT");
    expect(pick([at("JUST-LEFT", { x: 59.9, y: 400 })])).toBeNull();
    expect(pick([at("JUST-BELOW", { x: 200, y: 490.1 })])).toBeNull();
  });

  it("uses the bounds when there are no corner points", () => {
    const inside = { origin: { x: 150, y: 380 }, size: { width: 100, height: 40 } };
    const outside = { origin: { x: 150, y: 100 }, size: { width: 100, height: 40 } };
    expect(pick([{ data: "IN", bounds: inside }])).toBe("IN");
    expect(pick([{ data: "OUT", bounds: outside }])).toBeNull();
  });

  it("skips empty texts and trims the code", () => {
    expect(pick([code("   ", 200, 400), code("  LPN-1  ", 200, 420)])).toBe("LPN-1");
    expect(pick([code("", 200, 400)])).toBeNull();
    expect(pick([])).toBeNull();
  });
});

describe("pickAimedCode — the visible picture", () => {
  it("never reads a code centred off the screen, even before the window is measured", () => {
    // the analysis image sees a little past the preview's edges: a neighbouring row cut off by the screen
    expect(pick([code("OFF-TOP", 200, -20)], null)).toBeNull();
    expect(pick([code("OFF-RIGHT", 430, 400)], null)).toBeNull();
    // device pixels on a 3x screen would land off the picture too: not read (expo-camera 58 sends view points)
    expect(pick([code("PIXELS", 600, 1500, 180, 60)])).toBeNull();
  });

  it("before the window is measured, takes the code on screen nearest the picture's centre", () => {
    expect(pick([code("EDGE", 200, 100), code("MIDDLE", 190, 390)], null)).toBe("MIDDLE");
    expect(pick([code("ONLY", 200, 100)], null)).toBe("ONLY");
  });

  it("with nothing measured at all, takes the camera's first located code", () => {
    expect(pick([code("FIRST", 200, 100), code("SECOND", 200, 400)], null, null)).toBe("FIRST");
  });

  it("with only the window measured, still keeps to the window", () => {
    expect(pick([code("OUT", 200, 100), code("IN", 200, 400)], WINDOW, null)).toBe("IN");
    expect(pick([code("OUT", 200, 100)], WINDOW, null)).toBeNull();
  });
});

describe("pickAimedCode — results without geometry (never silently stops)", () => {
  it("takes a code without usable bounds when nothing located qualifies", () => {
    expect(pick([{ data: "NO-GEOMETRY" }])).toBe("NO-GEOMETRY");
    expect(pick([{ data: "EMPTY", cornerPoints: [], bounds: {} }])).toBe("EMPTY");
    expect(pick([code("OUT", 200, 100), { data: "UNKNOWN" }])).toBe("UNKNOWN");
  });

  it("prefers a located code in the window over one that cannot be judged", () => {
    expect(pick([{ data: "UNKNOWN" }, code("AIMED", 200, 400)])).toBe("AIMED");
  });
});
