import { ScrollView } from "react-native";

import { useBottomClearance } from "./use-bottom-clearance";

import type { ComponentProps } from "react";

/** The scroll content's own space under its last item, before the system bar's clearance is added. */
export const STATION_SCROLL_BOTTOM_PADDING = 24;

/**
 * The `ScrollView` of a station or form screen. Its content ends 24 plus the bottom clearance
 * (`useBottomClearance`) above the window's edge, so the last item is never under the system navigation bar
 * — also on a screen with no `BottomActionBar` (nothing else clears the bar there). Put the horizontal and
 * top padding in `contentContainerClassName`, never a `pb-*`: it would fight this one.
 */
export function StationScroll({
  contentContainerStyle,
  ...props
}: ComponentProps<typeof ScrollView>) {
  const clearance = useBottomClearance();
  return (
    <ScrollView
      {...props}
      contentContainerStyle={[
        contentContainerStyle,
        { paddingBottom: STATION_SCROLL_BOTTOM_PADDING + clearance },
      ]}
    />
  );
}
