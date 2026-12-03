import { Stack } from "expo-router";

import { RouteErrorBoundary } from "@/components/mobile/RouteErrorBoundary";
import { screenOnBackdrop } from "@/components/mobile/ScreenBackdrop";

export { RouteErrorBoundary as ErrorBoundary };

// A screen opened from outside this stack (a deep link) still has the tab's root under it.
export const unstable_settings = { anchor: "home" };

/**
 * One stack for the Chức năng tab and for the Việc của tôi tab: this folder is two route groups
 * (`(functions)`, `(my-work)`) with the same screens, so every list and station keeps its path
 * (`/fulfillment/picking/…`) and opens inside the tab that asked — back returns to that tab's root.
 * The tab bar stays visible over the root and the lists.
 */
export default function WorkTabLayout() {
  return <Stack screenOptions={{ headerShown: false }} screenLayout={screenOnBackdrop} />;
}
