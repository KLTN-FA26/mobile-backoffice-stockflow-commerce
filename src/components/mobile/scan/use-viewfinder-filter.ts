import { useRef } from "react";

import { frameCandidates } from "./scan-candidates";
import { pickAimedCode } from "./viewfinder-geometry";

import type { Rect, Size } from "./viewfinder-geometry";
import type { BarcodeScanningResult } from "expo-camera";
import type { LayoutChangeEvent } from "react-native";

/**
 * Keeps the two measurements the filter needs: the camera view's size (the space the camera reports in) and the
 * viewfinder window as it is drawn (from `ScanViewfinder`'s layout), both with the same top-left corner. Refs, not
 * state: they are read inside the camera callback and must not re-render the picture.
 */
export function useViewfinderFilter() {
  const frame = useRef<Size | null>(null);
  const window = useRef<Rect | null>(null);

  return {
    onCameraLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      const { width, height } = nativeEvent.layout;
      frame.current = { width, height };
    },
    onWindowLayout: (rect: Rect) => {
      window.current = rect;
    },
    /** The code of this frame the worker aims at (`pickAimedCode`), or `null` to read none. */
    pick: (result: BarcodeScanningResult) =>
      pickAimedCode(frameCandidates(result), window.current, frame.current),
  };
}
