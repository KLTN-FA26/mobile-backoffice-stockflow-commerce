import { Image, StyleSheet, View } from "react-native";

import backdrop from "../../../assets/brand/backdrop.png";

import type { ReactNode } from "react";

export const SCREEN_BACKDROP_TEST_ID = "screen-backdrop";

/**
 * Each signed-in screen's own opaque backdrop (owner, 2026-11-30): the dots and soft glows of the
 * sign-in screen as one pre-blurred image (`assets/brand/backdrop.png`, drawn from the colour tokens).
 * Opaque, so a screen pushed on top hides the one under it; an image, so there is no live blur.
 * Used as the stacks' `screenLayout`.
 */
export function ScreenBackdrop({ children }: { children: ReactNode }) {
  return (
    <View testID={SCREEN_BACKDROP_TEST_ID} className="flex-1 bg-bg-base">
      <Image
        source={backdrop}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      {children}
    </View>
  );
}

/** The stacks' `screenLayout`: every screen on its own backdrop. */
export const screenOnBackdrop = ({ children }: { children: ReactNode }) => (
  <ScreenBackdrop>{children}</ScreenBackdrop>
);
