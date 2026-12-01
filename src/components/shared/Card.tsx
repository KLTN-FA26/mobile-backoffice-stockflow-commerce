import { Pressable, View } from "react-native";

import { SHADOW_GLASS } from "@/lib/tokens";
import { cn } from "@/lib/utils";

import type { ViewProps } from "react-native";

export type CardProps = Omit<ViewProps, "style" | "hitSlop"> & {
  /** Padding, margins, gaps: the card look itself is fixed. */
  className?: string;
  /** Makes the whole card one button (role `button`, a tint while pressed), e.g. to open a record. */
  onPress?: () => void;
};

/** The card look (`ui-style.md`): radius 16, no border, surface background; the shadow separates it. */
/** Frosted glass over the app's dotted backdrop (owner, 2026-11-30): white at 70%, a brighter rim. */
export const GLASS_CARD_CLASS = "border border-bg-surface/80 bg-bg-surface/70";
export const CARD_CLASS = `rounded-lg ${GLASS_CARD_CLASS}`;

/**
 * A card-shaped block with the glass shadow (`SHADOW_GLASS`, no Android elevation): what `Section`, `RecordCard`, the hub menu
 * and the account cards are made of. Accessibility props go to the card itself.
 */
export function Card({ className, onPress, children, ...rest }: CardProps) {
  if (onPress === undefined) {
    return (
      <View {...rest} className={cn(CARD_CLASS, className)} style={SHADOW_GLASS}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      onPress={onPress}
      className={cn(CARD_CLASS, "active:bg-bg-subtle", className)}
      style={SHADOW_GLASS}
    >
      {children}
    </Pressable>
  );
}
