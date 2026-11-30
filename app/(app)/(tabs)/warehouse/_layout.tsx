import { Stack } from "expo-router";

import { TRANSPARENT } from "@/components/mobile/GlassPane";
import { RouteErrorBoundary } from "@/components/mobile/RouteErrorBoundary";
import { screenOnBackdrop } from "@/components/mobile/ScreenBackdrop";

export { RouteErrorBoundary as ErrorBoundary };

/** The warehouse tab's own stack: the tab bar stays visible over its hub and lists. */
export default function WarehouseTabLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: TRANSPARENT }}
      screenLayout={screenOnBackdrop}
    />
  );
}
