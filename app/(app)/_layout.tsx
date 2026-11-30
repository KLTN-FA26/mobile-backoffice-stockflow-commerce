import { Stack } from "expo-router";
import { useState } from "react";

import { TRANSPARENT } from "@/components/mobile/GlassPane";
import { ReloginSheet } from "@/components/mobile/ReloginSheet";
import { RouteErrorBoundary } from "@/components/mobile/RouteErrorBoundary";
import { screenOnBackdrop } from "@/components/mobile/ScreenBackdrop";
import { SessionExpiryBanner } from "@/components/mobile/SessionExpiryBanner";

export { RouteErrorBoundary as ErrorBoundary };

/**
 * The signed-in area. A session running out shows a banner on top; an expired one (or the banner's
 * button) opens the re-login sheet over the open screen, which stays mounted underneath. The camera
 * scanner opens full screen over whichever screen holds the scan field.
 */
export default function SignedInLayout() {
  const [reloginRequested, setReloginRequested] = useState(false);

  return (
    <ReloginSheet requested={reloginRequested} onRequestHandled={() => setReloginRequested(false)}>
      <SessionExpiryBanner onRelogin={() => setReloginRequested(true)}>
        <Stack
          screenOptions={{ headerShown: false, contentStyle: TRANSPARENT }}
          screenLayout={screenOnBackdrop}
        >
          <Stack.Screen name="scanner" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="place-map" options={{ presentation: "modal" }} />
          <Stack.Screen name="trip-map" options={{ presentation: "modal" }} />
        </Stack>
      </SessionExpiryBanner>
    </ReloginSheet>
  );
}
