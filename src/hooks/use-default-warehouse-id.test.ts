import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";
import { createElement } from "react";

import { MOBILE_STORAGE_KEYS } from "@/constants/mobile";

import { useAuthStore } from "@/lib/auth/auth-store";
import { meKeys } from "@/lib/auth/me-permissions";
import { kv } from "@/lib/platform/storage";
import { useAppStore } from "@/lib/store/use-app-store";

import { useDefaultWarehouseId } from "./use-default-warehouse-id";

import type { AuthUser } from "@/lib/auth/auth-store";
import type { MyPermissions } from "@/lib/auth/me-permissions";
import type { ReactNode } from "react";

const HOUR_MS = 3_600_000;
const ALICE: AuthUser = {
  userId: "u-alice",
  username: "alice",
  email: "alice@stockflow.vn",
  fullName: "Alice Nguyễn",
  status: "ACTIVE",
  roles: [],
  lastLoginAt: null,
  mustChangePassword: false,
};
const BOB: AuthUser = { ...ALICE, userId: "u-bob", username: "bob", fullName: "Bob Trần" };

const signIn = (user: AuthUser) => useAuthStore.getState().login(user, Date.now() + HOUR_MS);

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(QueryClientProvider, { client }, children);
const render = <T>(hook: () => T) => renderHook(hook, { wrapper });

/** The signed-in user's `/me/permissions`, seeded as the app would have it. */
function seedScope(user: AuthUser, scope: Pick<MyPermissions, "dataScope" | "warehouses">) {
  client.setQueryData(
    meKeys.sessionPermissions(user.userId, useAuthStore.getState().authorizationVersion),
    { roles: [], permissions: [], ...scope },
  );
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAppStore.setState(useAppStore.getInitialState(), true);
});

describe("useDefaultWarehouseId", () => {
  it("is null for a signed-in user when the stored map was damaged (null)", async () => {
    kv.set(
      MOBILE_STORAGE_KEYS.appStore,
      JSON.stringify({ state: { defaultWarehouseByUser: null }, version: 1 }),
    );
    await useAppStore.persist.rehydrate();
    signIn(ALICE);

    const { result } = await render(() => useDefaultWarehouseId());

    expect(result.current).toBeNull();
  });

  it("is null while signed out, even when somebody saved a default earlier", async () => {
    useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-a");

    const { result } = await render(() => useDefaultWarehouseId());

    expect(result.current).toBeNull();
  });

  it("is null for a signed-in user who chose none", async () => {
    signIn(ALICE);

    const { result } = await render(() => useDefaultWarehouseId());

    expect(result.current).toBeNull();
  });

  it("reads the signed-in user's own entry, not another user's", async () => {
    useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-a");
    useAppStore.getState().setDefaultWarehouse(BOB.userId, "wh-b");
    signIn(BOB);

    const { result } = await render(() => useDefaultWarehouseId());

    expect(result.current).toBe("wh-b");
  });

  it("follows the user switch and the store, in the same render", async () => {
    signIn(ALICE);
    const seen: (string | null)[] = [];
    const { result } = await render(() => {
      const id = useDefaultWarehouseId();
      seen.push(id);
      return id;
    });

    await act(async () => useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-a"));
    expect(result.current).toBe("wh-a");

    // Bob signs in on the same phone: he must never see Alice's warehouse, not even for one render.
    const rendersWithAlicesChoice = seen.length;
    await act(async () => signIn(BOB));
    expect(result.current).toBeNull();
    expect(seen.slice(rendersWithAlicesChoice)).not.toContain("wh-a");

    await act(async () => useAppStore.getState().setDefaultWarehouse(BOB.userId, "wh-b"));
    expect(result.current).toBe("wh-b");

    await act(async () => signIn(ALICE));
    expect(result.current).toBe("wh-a");

    await act(async () => useAuthStore.getState().logout());
    expect(result.current).toBeNull();
  });

  describe("a warehouse-scoped user (docs 00 phạm vi WAREHOUSE)", () => {
    const BDG = { id: "wh-bdg", prefix: "BDG" };
    const HNI = { id: "wh-hni", prefix: "HNI" };

    it("opens on the first assigned warehouse when none was chosen", async () => {
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "WAREHOUSE", warehouses: [BDG, HNI] });

      const { result } = await render(() => useDefaultWarehouseId());

      expect(result.current).toBe("wh-bdg");
    });

    it("keeps a chosen warehouse that is assigned", async () => {
      useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-hni");
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "WAREHOUSE", warehouses: [BDG, HNI] });

      const { result } = await render(() => useDefaultWarehouseId());

      expect(result.current).toBe("wh-hni");
    });

    it("replaces a chosen warehouse that is not assigned", async () => {
      useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-other");
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "WAREHOUSE", warehouses: [BDG] });

      const { result } = await render(() => useDefaultWarehouseId());

      expect(result.current).toBe("wh-bdg");
    });

    it("leaves another scope, or a BE that sends no list, to the stored choice", async () => {
      useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-other");
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "ALL", warehouses: [BDG] });
      const all = await render(() => useDefaultWarehouseId());
      expect(all.result.current).toBe("wh-other");

      seedScope(ALICE, { dataScope: "WAREHOUSE" });
      const unknown = await render(() => useDefaultWarehouseId());
      expect(unknown.result.current).toBe("wh-other");
    });
  });
});
