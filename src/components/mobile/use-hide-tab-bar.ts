import { useFocusEffect, useNavigation } from "expo-router";
import { useCallback } from "react";

/**
 * Hides the tab bar while a full-screen form or station is focused (mobile-backoffice.md: more room,
 * no tab switch by mistake mid-shift), and gives it back on the way out. `height: 0` as well as
 * `display: "none"`: `BottomActionBar` reads the tab bar height to know whether to take the bottom inset.
 */
export function useHideTabBar() {
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(() => {
      const tabs = navigation.getParent();
      tabs?.setOptions({ tabBarStyle: { display: "none", height: 0 } });
      return () => tabs?.setOptions({ tabBarStyle: undefined });
    }, [navigation]),
  );
}
