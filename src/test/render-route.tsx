import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderRouter } from "expo-router/testing-library";

import { makeQueryClient } from "@/lib/api/query-client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { meKeys } from "@/lib/auth/me-permissions";

import type { ComponentType, ReactNode } from "react";

/**
 * Mounts feature screens as Expo Router routes (its back button and links need the router),
 * with the app's query client and sheet provider, signed in with `permissions` seeded in the cache.
 */
export function renderRoutes(
  routes: Record<string, ComponentType>,
  permissions: readonly string[],
  initialUrl: string,
  /** The signed-in user's id; a UUID where the screen compares it with a BE UUID (e.g. the requester). */
  userId = "u-1",
  /** The warehouses `/me/permissions` assigns (BE #394); omitted = the BE sends no list (scope "unknown"). */
  warehouses?: readonly { id: string; prefix: string }[],
) {
  const queryClient = makeQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false }, mutations: { retry: false } });
  useAuthStore.getState().login(
    {
      userId,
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
    meKeys.sessionPermissions(userId, useAuthStore.getState().authorizationVersion),
    {
      roles: [],
      permissions: [...permissions],
      dataScope: "WAREHOUSE",
      ...(warehouses ? { warehouses: [...warehouses] } : {}),
    },
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
    </QueryClientProvider>
  );
  return renderRouter(routes, { initialUrl, wrapper });
}
