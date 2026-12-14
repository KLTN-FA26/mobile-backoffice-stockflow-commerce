import { Stack } from "expo-router";

import { RouteErrorBoundary } from "@/components/mobile/RouteErrorBoundary";
import { screenOnBackdrop } from "@/components/mobile/ScreenBackdrop";

export { RouteErrorBoundary as ErrorBoundary };

// A trip opened from a link still has the list under it.
export const unstable_settings = { anchor: "index" };

/** The driver's tab, "Chuyến của tôi" (P4): my trips, then one trip. The tab bar shows on the list only. */
export default function DriverTabLayout() {
  return <Stack screenOptions={{ headerShown: false }} screenLayout={screenOnBackdrop} />;
}
