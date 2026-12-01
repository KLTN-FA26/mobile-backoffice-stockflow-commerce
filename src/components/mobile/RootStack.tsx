import { Stack } from "expo-router";

import { MOBILE_ROUTES } from "@/constants/mobile";

import { WarehouseGate } from "./WarehouseGate";

import type { KnownAuthStatus } from "./AuthGate";

/**
 * The routes each state may open (Expo Router's protected routes): signed out, the login; signed in
 * without a working warehouse, its picker (N9); signed in with one, the app. `index` and
 * `dev-intl-probe` sit outside every guard.
 */
export function RootStack({ status }: { status: KnownAuthStatus }) {
  const signedIn = status === "authenticated";

  return (
    <WarehouseGate>
      {(needsChoice) => (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected
            guard={signedIn && !needsChoice}
            redirectTo={signedIn ? MOBILE_ROUTES.selectWarehouse : MOBILE_ROUTES.login}
          >
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && needsChoice} redirectTo={MOBILE_ROUTES.start}>
            <Stack.Screen name="select-warehouse" />
          </Stack.Protected>
          <Stack.Protected guard={status === "unauthenticated"}>
            <Stack.Screen name="login" />
          </Stack.Protected>
        </Stack>
      )}
    </WarehouseGate>
  );
}
