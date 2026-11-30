import { View } from "react-native";

import { GlassBackdrop } from "./GlassBackdrop";

import type { ReactNode } from "react";

/**
 * A card of frosted glass (owner, 2026-11-30: the sign-in screen's glass inside the app): white at 70%
 * with a brighter rim, over the dotted backdrop. Pair with `SHADOW_SM`.
 */
export const GLASS_CARD_CLASS = "border border-bg-surface/80 bg-bg-surface/70";

/** A screen on the dotted, blurred backdrop (`GlassBackdrop`): put the screen's content inside. */
export function GlassBackground({ children }: { children: ReactNode }) {
  return (
    <View className="flex-1 bg-bg-base">
      <GlassBackdrop />
      {children}
    </View>
  );
}
