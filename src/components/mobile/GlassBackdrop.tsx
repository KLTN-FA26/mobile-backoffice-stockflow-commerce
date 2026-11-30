import { BlurTargetView, BlurView } from "expo-blur";
import { useRef } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, Pattern, Rect } from "react-native-svg";

import { useThemeColors } from "@/hooks/use-theme-colors";

import type { ComponentRef } from "react";

export const GLASS_BACKDROP_TEST_ID = "glass-backdrop";

const DOT_GAP = 22;
const DOT_SIZE = 2;
const BLUR_INTENSITY = 60;

/** Flat round glows, as on the web `DotBackdrop`: position and size as fractions of the screen. */
const GLOWS = [
  { className: "bg-accent opacity-35", top: "12%", left: "-12%", size: "70%" },
  { className: "bg-dot-positive opacity-30", top: "48%", left: "40%", size: "64%" },
  { className: "bg-dot-warning opacity-20", top: "70%", left: "0%", size: "48%" },
] as const;

/**
 * The sign-in backdrop (web `DotBackdrop`, `ui-style.md` sign-in exception): a dot grid and three
 * flat round glows, softened by a blur. Depth from blur and a pattern — never a gradient. Hidden
 * from screen readers; place it first in a parent that fills the screen.
 */
export function GlassBackdrop() {
  const colors = useThemeColors();
  // Android blurs only what sits in a BlurTargetView; iOS and the web blur what is behind.
  const target = useRef<ComponentRef<typeof View>>(null);

  return (
    <View
      testID={GLASS_BACKDROP_TEST_ID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <BlurTargetView ref={target} style={StyleSheet.absoluteFill}>
        {GLOWS.map((glow) => (
          <View
            key={glow.className}
            className={`absolute aspect-square rounded-full ${glow.className}`}
            style={{ top: glow.top, left: glow.left, width: glow.size }}
          />
        ))}
      </BlurTargetView>
      <BlurView
        blurTarget={target}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={BLUR_INTENSITY}
        tint="light"
        style={StyleSheet.absoluteFill}
      />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="dots" width={DOT_GAP} height={DOT_GAP} patternUnits="userSpaceOnUse">
            <Rect width={DOT_SIZE} height={DOT_SIZE} fill={colors["border-strong"]} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dots)" />
      </Svg>
    </View>
  );
}
