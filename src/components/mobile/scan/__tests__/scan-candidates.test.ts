import { frameCandidates } from "../scan-candidates";

import type { BarcodeScanningResult } from "expo-camera";

const event = (extra: object = {}): BarcodeScanningResult => ({
  type: "qr",
  data: "FIRST",
  cornerPoints: [{ x: 1, y: 2 }],
  bounds: { origin: { x: 1, y: 2 }, size: { width: 3, height: 4 } },
  ...extra,
});

describe("frameCandidates", () => {
  it("without `barcodes` (iOS, Expo Go): the event's own code is the only candidate", () => {
    const result = event();
    expect(frameCandidates(result)).toEqual([result]);
  });

  it("patched Android: every code of the frame, with its corners and bounds", () => {
    const barcodes = [
      {
        data: "FIRST",
        cornerPoints: [{ x: 1, y: 2 }],
        bounds: { origin: { x: 1, y: 2 }, size: { width: 3, height: 4 } },
      },
      { data: "SECOND", cornerPoints: [{ x: 5, y: 6 }], bounds: {} },
    ];
    expect(frameCandidates(event({ barcodes }))).toEqual([
      barcodes[0],
      {
        data: "SECOND",
        cornerPoints: [{ x: 5, y: 6 }],
        bounds: { origin: undefined, size: undefined },
      },
    ]);
  });

  it("drops malformed entries and malformed points, and falls back to the event when none is usable", () => {
    const barcodes = [
      null,
      { data: 7 },
      {
        data: "OK",
        cornerPoints: [
          { x: "1", y: 2 },
          { x: 3, y: 4 },
        ],
      },
    ];
    expect(frameCandidates(event({ barcodes }))).toEqual([
      {
        data: "OK",
        cornerPoints: [{ x: 3, y: 4 }],
        bounds: { origin: undefined, size: undefined },
      },
    ]);
    const result = event({ barcodes: [{ nope: true }] });
    expect(frameCandidates(result)).toEqual([result]);
    const notAList = event({ barcodes: "x" });
    expect(frameCandidates(notAList)).toEqual([notAList]);
  });
});
