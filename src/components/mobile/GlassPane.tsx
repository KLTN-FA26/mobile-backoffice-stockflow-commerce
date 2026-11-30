import { View } from "react-native";

import { GLASS_CARD_CLASS } from "@/components/shared/Card";

import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";

export { GLASS_CARD_CLASS };

/** Stacks and scenes of the signed-in area: each screen draws its own backdrop (`ScreenBackdrop`). */
export const TRANSPARENT: ViewStyle = { backgroundColor: "transparent" };

/** A screen's root over its backdrop: fills the screen, no background of its own. */
export function GlassBackground({ children }: { children: ReactNode }) {
  return <View className="flex-1">{children}</View>;
}
