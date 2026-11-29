import { useContext } from "react";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { Text } from "@/components/ui";

import { ZONE_TOKEN } from "./zone";

import type { Zone } from "./zone";
import type { LucideIcon } from "lucide-react-native";
import type { ColorValue } from "react-native";

/**
 * Above the bottom inset: icon (28) + a 12 px label line at the 1.3 font-scale cap (~21) + padding.
 * The library's default (49) is sized for a 10 px label, below the type scale's 12 px floor.
 */
const TAB_BAR_CONTENT_HEIGHT = 60;
const TAB_ICON_SIZE = 22;
const TAB_LABEL_MIN_SCALE = 0.8;

type TabLabelProps = { focused: boolean; color: ColorValue; children: string };

/**
 * The tab name, through the app's `Text`: 12 px, capped at the 1.3 font-scale multiplier like
 * every other label (the library's own label scales without a cap on Android). One line that
 * shrinks to fit: at the cap "Thực hiện đơn" is wider than a quarter of the screen. It takes the
 * tint the bar passes, so the open tab's label wears its zone colour with the icon.
 */
function renderTabLabel({ focused, color, children }: TabLabelProps) {
  return (
    <Text
      variant="small"
      weight={focused ? "semibold" : "medium"}
      style={{ color }}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={TAB_LABEL_MIN_SCALE}
    >
      {children}
    </Text>
  );
}

/** A tab icon in the tint the tab bar passes (active / inactive). */
export function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Icon size={TAB_ICON_SIZE} color={typeof color === "string" ? color : undefined} />;
  };
}

/** The open tab's tint: the colour of its zone (icon and label). */
export function useZoneTint(): (zone: Zone) => string {
  const colors = useThemeColors();
  return (zone) => colors[ZONE_TOKEN[zone]];
}

/** Screen options shared by the four tabs: token colours, safe-area aware height, no header. */
export function useTabScreenOptions() {
  const colors = useThemeColors();
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;

  return {
    headerShown: false,
    tabBarActiveTintColor: colors["ink-primary"],
    tabBarInactiveTintColor: colors["ink-tertiary"],
    tabBarLabel: renderTabLabel,
    // The bar pads itself by the bottom inset; the height has to include it.
    tabBarStyle: {
      height: TAB_BAR_CONTENT_HEIGHT + bottomInset,
      backgroundColor: colors["bg-surface"],
      borderTopColor: colors["border-default"],
    },
    sceneStyle: { backgroundColor: colors["bg-base"] },
  };
}
