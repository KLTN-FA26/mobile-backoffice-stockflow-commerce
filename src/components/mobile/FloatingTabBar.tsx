import { BottomTabBarHeightCallbackContext } from "expo-router/js-tabs";
import { use } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useThemeColors } from "@/hooks/use-theme-colors";
import { SHADOW_SM } from "@/lib/tokens";
import { cn } from "@/lib/utils";

import { Text } from "@/components/ui";

import type { BottomTabBarProps } from "expo-router/js-tabs";
import type { LucideIcon } from "lucide-react-native";

export const FLOATING_TAB_BAR_TEST_ID = "floating-tab-bar";

export const TAB_ITEM_SIZE = 52;
const ICON_SIZE = 22;

/** The icon each tab draws in the floating bar, by route name (set by the tabs layout). */
export type TabIcons = Readonly<Record<string, LucideIcon>>;

/**
 * The tab bar (owner, 2026-11-30, reference shot): a white pill floating over the mist background,
 * with a soft shadow. The open tab is a blue pill with its icon and name; the others show their
 * icon only, named for screen readers. Hidden while a screen hides the bar (`useHideTabBar`).
 */
export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  icons,
}: BottomTabBarProps & { icons: TabIcons }) {
  const colors = useThemeColors();
  const onHeightChange = use(BottomTabBarHeightCallbackContext);
  const focusedOptions = descriptors[state.routes[state.index]?.key ?? ""]?.options;
  const hiddenBar = StyleSheet.flatten(focusedOptions?.tabBarStyle)?.display === "none";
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
      className="bg-bg-base px-[16px] pt-[8px]"
    >
      <View
        style={SHADOW_SM}
        className="flex-row items-center justify-between gap-[8px] rounded-full bg-bg-surface p-[6px]"
      >
        {routes.map((route) => {
          const focused = state.routes[state.index]?.key === route.key;
          const title = descriptors[route.key]?.options.title ?? route.name;
          const Icon = icons[route.name];
          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityLabel={title}
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              style={
                focused
                  ? { height: TAB_ITEM_SIZE }
                  : { width: TAB_ITEM_SIZE, height: TAB_ITEM_SIZE }
              }
              className={cn(
                "items-center justify-center rounded-full",
                // Icon-only tabs are one square size; the open pill takes the rest, so the bar stays even.
                focused
                  ? "min-w-0 flex-1 flex-row gap-[8px] bg-brand px-[16px]"
                  : "shrink-0 active:bg-bg-subtle",
              )}
            >
              {Icon ? (
                <Icon size={ICON_SIZE} color={colors[focused ? "ink-inverse" : "ink-tertiary"]} />
              ) : null}
              {focused ? (
                <Text variant="meta" weight="semibold" tone="inverse" numberOfLines={1}>
                  {title}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
