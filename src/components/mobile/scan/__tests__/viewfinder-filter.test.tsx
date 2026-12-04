/**
 * The scanner reads only what is in the viewfinder window: a code whose centre is outside it is ignored (single and
 * continuous), a code without usable bounds is taken. The camera view and the window report their layout as on a device.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { __scanBarcode, __scanBarcodeAt, __setCameraPermission } from "@/test/mocks/expo-camera";

import { LiveCamera } from "../LiveCamera";
import { VIEWFINDER_ROW_TEST_ID, VIEWFINDER_WINDOW_TEST_ID } from "../ScanViewfinder";
import { subscribeScan } from "../scan-bus";

import type { ScanMode } from "../use-scan-camera";

const layout = (width: number, height: number, x = 0, y = 0) => ({
  nativeEvent: { layout: { x, y, width, height } },
});

// A 400x800 picture; the 280x180 window is at x 60..340, y 310..490 (row at y 310, window at x 60 in the row).
const IN_WINDOW = {
  cornerPoints: [
    { x: 190, y: 395 },
    { x: 210, y: 405 },
  ],
};
const NEIGHBOUR = {
  cornerPoints: [
    { x: 190, y: 195 },
    { x: 210, y: 205 },
  ],
};

async function open(mode: ScanMode, measured = true) {
  __setCameraPermission({ granted: true });
  const onClose = jest.fn();
  const received: string[] = [];
  subscribeScan("r-1", (code) => received.push(code));
  await render(<LiveCamera requestId="r-1" mode={mode} onClose={onClose} />);
  if (measured) {
    await act(async () => {
      fireEvent(screen.getByTestId("camera-view"), "layout", layout(400, 800));
      fireEvent(screen.getByTestId(VIEWFINDER_ROW_TEST_ID), "layout", layout(400, 180, 0, 310));
      fireEvent(screen.getByTestId(VIEWFINDER_WINDOW_TEST_ID), "layout", layout(280, 180, 60, 0));
    });
  }
  return { received, onClose };
}

describe("viewfinder filter", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("continuous: ignores a neighbour outside the window and takes the code inside it", async () => {
    const { received } = await open("continuous");

    await __scanBarcodeAt(["BIN-NEIGHBOUR", NEIGHBOUR]);
    expect(received).toEqual([]);

    await __scanBarcodeAt(["LPN-AIMED", IN_WINDOW], ["BIN-NEIGHBOUR", NEIGHBOUR]);
    expect(received).toEqual(["LPN-AIMED"]);
  });

  it("single: a neighbour does not close the camera; the aimed code does", async () => {
    const { onClose } = await open("single");

    await __scanBarcodeAt(["BIN-NEIGHBOUR", NEIGHBOUR]);
    await act(async () => jest.advanceTimersByTime(1000));
    expect(onClose).not.toHaveBeenCalled();

    await __scanBarcodeAt(["LPN-AIMED", IN_WINDOW]);
    await act(async () => jest.advanceTimersByTime(1000));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("takes a code without usable bounds (continuous)", async () => {
    const { received } = await open("continuous");

    await __scanBarcode("NO-GEOMETRY");

    expect(received).toEqual(["NO-GEOMETRY"]);
  });

  it("takes every code while the layout is not measured yet", async () => {
    const { received } = await open("continuous", false);

    await __scanBarcodeAt(["BIN-NEIGHBOUR", NEIGHBOUR]);

    expect(received).toEqual(["BIN-NEIGHBOUR"]);
  });
});
