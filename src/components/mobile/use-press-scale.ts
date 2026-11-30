import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { MOTION_MS } from "@/lib/tokens";

/** How far a pressed control shrinks: enough to feel, small enough not to move the layout. */
export const PRESS_SCALE = 0.92;

/**
 * Press feedback for a tile or tab (owner, 2026-12-01: the app felt stiff): the control shrinks while the finger is
 * down and springs back on release, in `MOTION_MS.fast`. With Reduce Motion on it stays still.
 */
export function usePressScale() {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const to = (value: number) => {
    if (!reduceMotion) scale.set(withTiming(value, { duration: MOTION_MS.fast }));
  };
  return { style, onPressIn: () => to(PRESS_SCALE), onPressOut: () => to(1) };
}
