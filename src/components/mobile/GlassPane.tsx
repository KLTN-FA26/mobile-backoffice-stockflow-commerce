import { View } from "react-native";

import { GLASS_CARD_CLASS } from "@/components/shared/Card";

import { GlassBackdrop } from "./GlassBackdrop";

import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";

export { GLASS_CARD_CLASS };

/** Screens and stacks of the signed-in area let the one backdrop show through. */
export const TRANSPARENT: ViewStyle = { backgroundColor: "transparent" };

/**
 * The signed-in area on one dotted, blurred backdrop (owner, 2026-11-30: the sign-in screen's glass
 * inside the app), drawn once in the layout so a screen change does not redraw the blur.
 */
export function AppBackdrop({ children }: { children: ReactNode }) {
  return (
    <View className="flex-1 bg-bg-base">
      <GlassBackdrop />
      {children}
    </View>
  );
}

/** A screen's root over the backdrop: fills the screen, no background of its own. */
export function GlassBackground({ children }: { children: ReactNode }) {
  return <View className="flex-1">{children}</View>;
}
