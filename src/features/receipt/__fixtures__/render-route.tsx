import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderRouter } from "expo-router/testing-library";

import { makeQueryClient } from "@/lib/api/query-client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { meKeys } from "@/lib/auth/me-permissions";

import type { ComponentType, ReactNode } from "react";

/**
 * Mounts one receipt screen as an Expo Router route (its back button and links need the router),
 * with the app's query client and sheet provider, signed in with `permissions` seeded in the cache.
 */
export function renderReceiptRoute(
  route: string,
  Screen: ComponentType,
  permissions: readonly string[],
  initialUrl: string,
) {
  const queryClient = makeQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false }, mutations: { retry: false } });
  useAuthStore.getState().login(
    {
      userId: "u-1",
      username: "kho.bd1",
      email: "kho@stockflow.vn",
      fullName: "Kho",
      status: "ACTIVE",
      roles: [],
      lastLoginAt: null,
      mustChangePassword: false,
    },
    Date.now() + 3_600_000,
  );
  queryClient.setQueryData(
    meKeys.sessionPermissions("u-1", useAuthStore.getState().authorizationVersion),
    { roles: [], permissions: [...permissions], dataScope: "WAREHOUSE" },
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
    </QueryClientProvider>
  );
  return renderRouter({ [route]: Screen }, { initialUrl, wrapper });
}
