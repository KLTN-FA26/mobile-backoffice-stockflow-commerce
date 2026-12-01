import { useContext } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { MOTION_MS } from "@/lib/tokens";

import { Text } from "@/components/ui";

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

/**
 * A tab icon in the tint the tab bar passes (active / inactive); the open tab also gets a short pill
 * above its icon (`ui-style.md` §3), so the open tab is not told by colour alone.
 */
export function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return (
      <View className="items-center gap-[4px]">
        <View className={focused ? "h-[4px] w-[20px] rounded-full bg-brand" : "h-[4px] w-[20px]"} />
        <Icon size={TAB_ICON_SIZE} color={typeof color === "string" ? color : undefined} />
      </View>
    );
  };
}

/** Screen options shared by the four tabs: token colours, safe-area aware height, no header. */
export function useTabScreenOptions() {
  const colors = useThemeColors();
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const reduceMotion = useReducedMotion();

  return {
    headerShown: false,
    // Switching tabs slides the screens a little (owner, 2026-12-01); still with Reduce Motion on.
    animation: reduceMotion ? ("none" as const) : ("shift" as const),
    transitionSpec: { animation: "timing" as const, config: { duration: MOTION_MS.standard } },
    tabBarActiveTintColor: colors.brand,
    tabBarInactiveTintColor: colors["ink-tertiary"],
    tabBarLabel: renderTabLabel,
    // The bar pads itself by the bottom inset; the height has to include it.
    tabBarStyle: {
      height: TAB_BAR_CONTENT_HEIGHT + bottomInset,
      backgroundColor: colors["bg-surface"],
      // No top border (`ui-style.md`): the bar sits on the mist background by colour alone.
      borderTopWidth: 0,
    },
    // Opaque: a tab not open must never show (or take taps) under the open one. Each screen
    // draws its own dotted backdrop (`ScreenBackdrop`).
    sceneStyle: { backgroundColor: colors["bg-base"] },
  };
}
