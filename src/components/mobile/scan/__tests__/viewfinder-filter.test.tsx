/**
 * The scanner reads only what is in the viewfinder window: a code whose centre is outside it is ignored (single and
 * continuous), a code without usable bounds is taken; of a frame's codes (patched Android camera), the one nearest the
 * window's centre. The camera view and the window report their layout as on a device.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import {
  __cameraReady,
  __scanBarcode,
  __scanBarcodeAt,
  __scanFrame,
  __setCameraPermission,
} from "@/test/mocks/expo-camera";

import { LiveCamera } from "../LiveCamera";
import { VIEWFINDER_ROW_TEST_ID, VIEWFINDER_WINDOW_TEST_ID } from "../ScanViewfinder";
import { subscribeScan } from "../scan-bus";
import { forgetScanTiming } from "../use-scan-timing";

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

// Row 1 of a pick sheet in the window's middle; row 0 above it, still in the window; row 2 below the window.
const ROW_0 = { cornerPoints: [{ x: 200, y: 330 }] };
const ROW_1 = { cornerPoints: [{ x: 205, y: 402 }] };
const ROW_2 = { cornerPoints: [{ x: 200, y: 520 }] };

async function open(mode: ScanMode, measured = true, showTiming = false) {
  __setCameraPermission({ granted: true });
  const onClose = jest.fn();
  const received: string[] = [];
  subscribeScan("r-1", (code) => received.push(code));
  await render(
    <LiveCamera requestId="r-1" mode={mode} onClose={onClose} showTiming={showTiming} />,
  );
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

  it("a frame with many codes: takes the one nearest the window's centre, not the camera's first", async () => {
    const { received } = await open("continuous");

    await __scanFrame(["ROW-2", ROW_2], ["ROW-0", ROW_0], ["ROW-1", ROW_1]);

    expect(received).toEqual(["ROW-1"]);
  });

  it("a frame whose codes are all outside the window reads nothing (single stays open)", async () => {
    const { onClose } = await open("single");

    await __scanFrame(["ROW-2", ROW_2], ["BIN-NEIGHBOUR", NEIGHBOUR]);
    await act(async () => jest.advanceTimersByTime(1000));

    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not take a code off the screen before the window is measured", async () => {
    const { received } = await open("continuous", false);
    await act(async () => {
      fireEvent(screen.getByTestId("camera-view"), "layout", layout(400, 800));
    });

    await __scanBarcodeAt(["OFF-SCREEN", { cornerPoints: [{ x: 200, y: 830 }] }]);
    await __scanBarcodeAt(["ON-SCREEN", { cornerPoints: [{ x: 200, y: 700 }] }]);

    expect(received).toEqual(["ON-SCREEN"]);
  });
});

describe("scan timing (dev flag)", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    forgetScanTiming();
  });
  afterEach(() => jest.useRealTimers());

  it("is not shown without the flag", async () => {
    await open("continuous");
    await __cameraReady();
    await __scanFrame(["ROW-1", ROW_1]);

    expect(screen.queryByTestId("scan-timing")).toBeNull();
  });

  it("continuous: times each code from the camera being ready, then from the previous code, with the frames skipped", async () => {
    await open("continuous", true, true);
    await __cameraReady();

    await act(async () => jest.advanceTimersByTime(300));
    await __scanFrame(["BIN-NEIGHBOUR", NEIGHBOUR]);
    await act(async () => jest.advanceTimersByTime(540));
    await __scanFrame(["ROW-1", ROW_1]);
    expect(
      screen.getByText("Đọc được sau 0,84 s từ lúc camera sẵn sàng · bỏ 1 khung có mã"),
    ).toBeOnTheScreen();

    await act(async () => jest.advanceTimersByTime(1200));
    await __scanFrame(["ROW-0", ROW_0]);
    expect(
      screen.getByText("Đọc được sau 1,20 s từ mã trước · bỏ 0 khung có mã"),
    ).toBeOnTheScreen();
  });

  it("single: the next opening shows the time of the code that closed the camera", async () => {
    const first = await open("single", true, true);
    await __cameraReady();
    await act(async () => jest.advanceTimersByTime(450));
    await __scanFrame(["ROW-1", ROW_1]);
    await act(async () => jest.advanceTimersByTime(1000));
    expect(first.onClose).toHaveBeenCalledTimes(1);
    screen.unmount();

    await open("single", true, true);

    expect(
      screen.getByText("Đọc được sau 0,45 s từ lúc camera sẵn sàng · bỏ 0 khung có mã"),
    ).toBeOnTheScreen();
  });
});
