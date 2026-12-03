import { isInViewfinder, scanCentre } from "../viewfinder-geometry";

import type { Rect, Size } from "../viewfinder-geometry";

// A 400x800 picture; the 280x180 window centred in it: x 60..340, y 310..490.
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

describe("scanCentre", () => {
  it("is the mean of the corner points, whatever order the platform lists them in", () => {
    const iosOrder = [
      corners(200, 400)[3],
      corners(200, 400)[2],
      corners(200, 400)[0],
      corners(200, 400)[1],
    ];
    expect(scanCentre({ cornerPoints: iosOrder }, FRAME)).toEqual({ x: 200, y: 400 });
  });

  it("follows a tilted code by its corners", () => {
    const tilted = [
      { x: 100, y: 100 },
      { x: 140, y: 120 },
      { x: 120, y: 160 },
      { x: 80, y: 140 },
    ];
    expect(scanCentre({ cornerPoints: tilted }, FRAME)).toEqual({ x: 110, y: 130 });
  });

  it("falls back to the bounds' centre when there are no corner points", () => {
    const bounds = { origin: { x: 10, y: 20 }, size: { width: 100, height: 40 } };
    expect(scanCentre({ cornerPoints: [], bounds }, FRAME)).toEqual({ x: 60, y: 40 });
    expect(scanCentre({ bounds }, FRAME)).toEqual({ x: 60, y: 40 });
  });

  it("has no centre without usable geometry", () => {
    expect(scanCentre({}, FRAME)).toBeNull();
    expect(scanCentre({ cornerPoints: [], bounds: {} }, FRAME)).toBeNull();
    // the empty rectangle expo documents, and the all-zero result of a path without geometry
    const empty = { origin: { x: 0, y: 0 }, size: { width: 0, height: 0 } };
    expect(scanCentre({ cornerPoints: [], bounds: empty }, FRAME)).toBeNull();
    expect(scanCentre({ cornerPoints: [{ x: 0, y: 0 }], bounds: empty }, FRAME)).toBeNull();
    expect(scanCentre({ cornerPoints: [{ x: Number.NaN, y: 3 }] }, FRAME)).toBeNull();
  });

  it("has no centre when the numbers are not in view points (far outside the picture)", () => {
    // device pixels on a 3x screen: the code at view point (200, 400) arrives as (600, 1200)
    const pixels = corners(600, 1200, 180, 60);
    expect(scanCentre({ cornerPoints: pixels }, FRAME)).toBeNull();
    // ... and is not judged when the picture's size is not known yet
    expect(scanCentre({ cornerPoints: pixels }, null)).toEqual({ x: 600, y: 1200 });
  });
});

describe("isInViewfinder", () => {
  it("takes a code centred inside the window", () => {
    expect(isInViewfinder({ cornerPoints: corners(200, 400) }, WINDOW, FRAME)).toBe(true);
  });

  it("ignores a neighbouring code outside the window, above, below, left and right", () => {
    for (const [x, y] of [
      [200, 200],
      [200, 600],
      [30, 400],
      [370, 400],
    ] as const) {
      expect(isInViewfinder({ cornerPoints: corners(x, y) }, WINDOW, FRAME)).toBe(false);
    }
  });

  it("judges by the centre, not by the corners: a wide code leaning out is still taken", () => {
    expect(isInViewfinder({ cornerPoints: corners(70, 400, 120, 20) }, WINDOW, FRAME)).toBe(true);
    expect(isInViewfinder({ cornerPoints: corners(40, 400, 120, 20) }, WINDOW, FRAME)).toBe(false);
  });

  it("counts the window's edges as inside", () => {
    expect(isInViewfinder({ cornerPoints: [{ x: 60, y: 310 }] }, WINDOW, FRAME)).toBe(true);
    expect(isInViewfinder({ cornerPoints: [{ x: 340, y: 490 }] }, WINDOW, FRAME)).toBe(true);
    expect(isInViewfinder({ cornerPoints: [{ x: 59.9, y: 400 }] }, WINDOW, FRAME)).toBe(false);
    expect(isInViewfinder({ cornerPoints: [{ x: 200, y: 490.1 }] }, WINDOW, FRAME)).toBe(false);
  });

  it("uses the bounds when there are no corner points", () => {
    const inside = { origin: { x: 150, y: 380 }, size: { width: 100, height: 40 } };
    const outside = { origin: { x: 150, y: 100 }, size: { width: 100, height: 40 } };
    expect(isInViewfinder({ bounds: inside }, WINDOW, FRAME)).toBe(true);
    expect(isInViewfinder({ bounds: outside }, WINDOW, FRAME)).toBe(false);
  });

  it("takes the code when the result has no usable bounds (never silently stops)", () => {
    expect(isInViewfinder({}, WINDOW, FRAME)).toBe(true);
    expect(isInViewfinder({ cornerPoints: [], bounds: {} }, WINDOW, FRAME)).toBe(true);
  });

  it("takes the code when the window is not measured yet", () => {
    expect(isInViewfinder({ cornerPoints: corners(200, 100) }, null, FRAME)).toBe(true);
    expect(isInViewfinder({ cornerPoints: corners(200, 100) }, WINDOW, null)).toBe(false);
  });

  it("takes the code when Android-style pixel coordinates arrive (3x screen): cannot be judged, not dropped", () => {
    // a code reported in device pixels lands far outside the picture's points: it cannot be judged, so it is taken
    expect(isInViewfinder({ cornerPoints: corners(600, 1500, 180, 60) }, WINDOW, FRAME)).toBe(true);
  });
});
