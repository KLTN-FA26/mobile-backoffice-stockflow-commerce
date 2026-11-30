import { View } from "react-native";

import { GLASS_CARD_CLASS } from "@/components/shared/Card";

import type { ReactNode } from "react";

export { GLASS_CARD_CLASS };

/** A screen's root over its backdrop: fills the screen, no background of its own. */
export function GlassBackground({ children }: { children: ReactNode }) {
  return <View className="flex-1">{children}</View>;
}
