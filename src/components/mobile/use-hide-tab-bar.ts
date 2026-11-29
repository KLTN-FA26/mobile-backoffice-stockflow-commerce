import { useFocusEffect, useNavigation } from "expo-router";
import { useCallback, useEffect, useRef } from "react";

import { useTabScreenOptions } from "./tab-bar";

/**
 * Hides the tab bar while a full-screen form or station is focused (mobile-backoffice.md: more room,
 * no tab switch by mistake mid-shift), and gives it back on the way out. `height: 0` as well as
 * `display: "none"`: `BottomActionBar` reads the tab bar height to know whether to take the bottom
 * inset. On the way out it sets the app's own style again: `setOptions` overrides the layout's
 * `screenOptions`, so clearing it would leave the library's default bar.
 */
export function useHideTabBar() {
  const navigation = useNavigation();
  const { tabBarStyle } = useTabScreenOptions();
  // A new object each render: kept in a ref so the focus effect does not re-run on every render.
  const ownStyle = useRef(tabBarStyle);
  useEffect(() => {
    ownStyle.current = tabBarStyle;
  });
  useFocusEffect(
    useCallback(() => {
      const tabs = navigation.getParent();
      tabs?.setOptions({ tabBarStyle: { display: "none", height: 0 } });
      return () => tabs?.setOptions({ tabBarStyle: ownStyle.current });
    }, [navigation]),
  );
}
