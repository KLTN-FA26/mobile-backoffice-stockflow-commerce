import { useRef } from "react";

import type { Rect } from "./viewfinder-geometry";
import type { LayoutChangeEvent } from "react-native";

/**
 * The viewfinder window sits in a row, the row in the overlay: both layouts are needed for the window's position in the
 * overlay's coordinates. Reports it (once both are known, and again when either changes).
 */
export function useWindowLayout(onWindowLayout?: (rect: Rect) => void) {
  const rowTop = useRef<number | null>(null);
  const box = useRef<Rect | null>(null);

  const report = () => {
    if (rowTop.current === null || box.current === null) return;
    onWindowLayout?.({ ...box.current, y: box.current.y + rowTop.current });
  };

  return {
    onRowLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      rowTop.current = nativeEvent.layout.y;
      report();
    },
    onBoxLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      box.current = nativeEvent.layout;
      report();
    },
  };
}
