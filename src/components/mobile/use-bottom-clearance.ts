import { BottomTabBarHeightContext } from "expo-router/js-tabs";
import { useContext } from "react";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

/**
 * How far the bottom of a screen's content must stay clear of the system's own bottom bar (the Android
 * 3-button / gesture bar, the iOS home indicator). With the tab bar showing it takes that inset itself, so
 * the screen adds nothing (0); with no tab bar below it — a screen that hides the bar (`useHideTabBar`),
 * or one outside the tabs — the screen reaches the window's edge and adds the bottom inset itself.
 *
 * The one rule for every station and form screen: `BottomActionBar` and the bottom padding of the screen's
 * scroll content (`StationScroll`) both read it, so nothing the user must reach sits under the system bar.
 */
export function useBottomClearance(): number {
  const insets = useContext(SafeAreaInsetsContext);
  // React Navigation's tab bar height for this scene: undefined outside the tabs, 0 while the bar is hidden
  // (`FloatingTabBar` reports 0 when it is — a hidden bar draws nothing, so no layout event would).
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  return tabBarHeight > 0 ? 0 : (insets?.bottom ?? 0);
}
