import { useRef } from "react";

import { isInViewfinder } from "./viewfinder-geometry";

import type { Rect, ScanGeometry, Size } from "./viewfinder-geometry";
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
    /** `true` when the code is in the aiming window, or when that cannot be told. */
    isAimed: (result: ScanGeometry) => isInViewfinder(result, window.current, frame.current),
  };
}
