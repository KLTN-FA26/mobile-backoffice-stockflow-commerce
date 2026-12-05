import { BottomTabBarHeightCallbackContext } from "expo-router/js-tabs";
import { use, useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { SHADOW_SM } from "@/lib/tokens";
import { cn } from "@/lib/utils";

import { usePressScale } from "./use-press-scale";

import type { BottomTabBarProps } from "expo-router/js-tabs";
import type { LucideIcon } from "lucide-react-native";

export const FLOATING_TAB_BAR_TEST_ID = "floating-tab-bar";

export const TAB_ITEM_SIZE = 64;
const ICON_SIZE = 30;
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type TabItemProps = {
  title: string;
  focused: boolean;
  Icon: TabIcons[string] | undefined;
  onPress: () => void;
};

/**
 * One tab, icon only (owner, 2026-12-03: no visible text, not even on the open tab). The open tab is the green
 * circle with a white icon; the others are a grey icon. Every tab is a 64 pt square (≥ 44 pt), named for
 * screen readers by its title, and gives under the finger (owner, 2026-12-01).
 */
function TabItem({ title, focused, Icon, onPress }: TabItemProps) {
  const colors = useThemeColors();
  const press = usePressScale();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[{ width: TAB_ITEM_SIZE, height: TAB_ITEM_SIZE }, press.style]}
      className={cn(
        "shrink-0 items-center justify-center rounded-full",
        focused ? "bg-positive" : undefined,
      )}
    >
      {Icon ? (
        <Icon size={ICON_SIZE} color={colors[focused ? "ink-inverse" : "ink-tertiary"]} />
      ) : null}
    </AnimatedPressable>
  );
}

/** Where a tab's own stack stands (0 = its root); React Navigation keeps it on the route, untyped for a tab view. */
function stackIndex(route: object | undefined): number {
  if (!route || !("state" in route)) return 0;
  const nested = route.state;
  return typeof nested === "object" &&
    nested !== null &&
    "index" in nested &&
    typeof nested.index === "number"
    ? nested.index
    : 0;
}

/** The icon each tab draws in the floating bar, by route name (set by the tabs layout). */
export type TabIcons = Readonly<Record<string, LucideIcon>>;

/**
 * The tab bar (owner, 2026-11-30, reference shot): a white pill floating over the mist background,
 * with a soft shadow. Icons only (owner, 2026-12-03): the open tab is a green circle, the others a grey icon,
 * all named for screen readers. Shown only on a tab's root; hidden on every screen pushed above it, and while a
 * screen hides the bar (`useHideTabBar`).
 */
export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  icons,
}: BottomTabBarProps & { icons: TabIcons }) {
  const onHeightChange = use(BottomTabBarHeightCallbackContext);
  const focusedOptions = descriptors[state.routes[state.index]?.key ?? ""]?.options;
  // Only a tab's root shows the bar (owner, 2026-12-06): any screen pushed on the tab's stack hides it, so it never
  // sits over a list's FAB or a screen's last rows
  const pushed = stackIndex(state.routes[state.index]) > 0;
  const hiddenBar = pushed || StyleSheet.flatten(focusedOptions?.tabBarStyle)?.display === "none";
  // A hidden bar draws nothing, so no layout event ever tells React Navigation its height is gone: it would keep
  // the last one and every screen would still think a bar sits under it (`BottomTabBarHeightContext`, read by
  // `useBottomClearance`). Say 0 while hidden; shown again, the `onLayout` below reports the real height.
  useEffect(() => {
    if (hiddenBar) onHeightChange?.(0);
  }, [hiddenBar, onHeightChange]);
  if (hiddenBar) return null;

  // A tab whose group has nothing left is hidden by the layout (`href: null`).
  const routes = state.routes.filter((route) => {
    const options: object = descriptors[route.key]?.options ?? {};
    return !("hidden" in options && options.hidden === true);
  });

  return (
    <View
      testID={FLOATING_TAB_BAR_TEST_ID}
      onLayout={(event) => onHeightChange?.(event.nativeEvent.layout.height)}
      style={{ paddingBottom: insets.bottom + 8 }}
      className="px-[16px] pt-[8px]"
    >
      <View
        style={SHADOW_SM}
        className="flex-row items-center justify-around gap-[8px] rounded-full bg-bg-surface p-[6px]"
      >
        {routes.map((route) => {
          const focused = state.routes[state.index]?.key === route.key;
          const title = descriptors[route.key]?.options.title ?? route.name;
          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <TabItem
              key={route.key}
              title={title}
              focused={focused}
              Icon={icons[route.name]}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}
