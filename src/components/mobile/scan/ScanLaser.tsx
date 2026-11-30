import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

/** One pass top to bottom: a "the scanner is reading" signal, not a UI transition (like `RefetchBar`'s sweep). */
const SWEEP_MS = 1600;
const LINE_HEIGHT = 2;
const GLOW_HEIGHT = 10;

/**
 * The red-laser line of a handheld scanner, as an `accent` line sweeping up and down the viewfinder window. With Reduce
 * Motion it stays still across the middle: still says "aim here", without the movement.
 */
export function ScanLaser({ height }: { height: number }) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0.5);

  useEffect(() => {
    if (reduceMotion) return;
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(progress);
      progress.value = 0.5;
    };
  }, [progress, reduceMotion]);

  const sweep = useAnimatedStyle(() => ({
    transform: [{ translateY: progress.value * (height - GLOW_HEIGHT) }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className="absolute inset-x-[12px] top-0 justify-center"
      style={[{ height: GLOW_HEIGHT }, sweep]}
    >
      <View className="absolute inset-0 rounded-full bg-accent/25" />
      <View className="rounded-full bg-accent" style={{ height: LINE_HEIGHT }} />
    </Animated.View>
  );
}
