import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";
import { createElement } from "react";

import { MOBILE_STORAGE_KEYS } from "@/constants/mobile";
import { WAREHOUSE_PERMISSIONS } from "@/constants/permissions";

import { useAuthStore } from "@/lib/auth/auth-store";
import { meKeys } from "@/lib/auth/me-permissions";
import { kv } from "@/lib/platform/storage";
import { warehouseOptionKeys } from "@/lib/references/warehouse-options";
import { useAppStore } from "@/lib/store/use-app-store";

import {
  resolveWorkingWarehouse,
  useWorkingWarehouse,
  useWorkingWarehouseId,
} from "./use-working-warehouse";

import type { AuthUser } from "@/lib/auth/auth-store";
import type { MyPermissions } from "@/lib/auth/me-permissions";
import type { WarehouseOption } from "@/lib/references/warehouse-options";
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
function seedScope(
  user: AuthUser,
  scope: Pick<MyPermissions, "dataScope" | "warehouses">,
  permissions: string[] = [],
) {
  client.setQueryData(
    meKeys.sessionPermissions(user.userId, useAuthStore.getState().authorizationVersion),
    { roles: [], permissions, ...scope },
  );
}

/** Signed in with the warehouse list readable, holding wh-a and wh-b (a stored choice is checked against it). */
function signInWithList(user: AuthUser) {
  signIn(user);
  seedScope(user, { dataScope: "ALL" }, [WAREHOUSE_PERMISSIONS.read]);
  client.setQueryData(warehouseOptionKeys.active(), [
    option("wh-a", "A", "Kho A"),
    option("wh-b", "B", "Kho B"),
  ]);
}

const option = (warehouseId: string, code: string, name: string): WarehouseOption => ({
  warehouseId,
  code,
  name,
  active: true,
});

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAppStore.setState(useAppStore.getInitialState(), true);
});

describe("useWorkingWarehouseId", () => {
  it("is null for a signed-in user when the stored map was damaged (null)", async () => {
    kv.set(
      MOBILE_STORAGE_KEYS.appStore,
      JSON.stringify({ state: { defaultWarehouseByUser: null }, version: 1 }),
    );
    await useAppStore.persist.rehydrate();
    signIn(ALICE);

    const { result } = await render(() => useWorkingWarehouseId());

    expect(result.current).toBeNull();
  });

  it("is null while signed out, even when somebody saved a default earlier", async () => {
    useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-a");

    const { result } = await render(() => useWorkingWarehouseId());

    expect(result.current).toBeNull();
  });

  it("is null for a signed-in user who chose none", async () => {
    signIn(ALICE);

    const { result } = await render(() => useWorkingWarehouseId());

    expect(result.current).toBeNull();
  });

  it("reads the signed-in user's own entry, not another user's", async () => {
    useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-a");
    useAppStore.getState().setDefaultWarehouse(BOB.userId, "wh-b");
    signInWithList(BOB);

    const { result } = await render(() => useWorkingWarehouseId());

    expect(result.current).toBe("wh-b");
  });

  it("follows the user switch and the store, in the same render", async () => {
    signInWithList(ALICE);
    const seen: (string | null)[] = [];
    const { result } = await render(() => {
      const id = useWorkingWarehouseId();
      seen.push(id);
      return id;
    });

    await act(async () => useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-a"));
    expect(result.current).toBe("wh-a");

    // Bob signs in on the same phone: he must never see Alice's warehouse, not even for one render.
    const rendersWithAlicesChoice = seen.length;
    await act(async () => signInWithList(BOB));
    expect(result.current).toBeNull();
    expect(seen.slice(rendersWithAlicesChoice)).not.toContain("wh-a");

    await act(async () => useAppStore.getState().setDefaultWarehouse(BOB.userId, "wh-b"));
    expect(result.current).toBe("wh-b");

    await act(async () => signInWithList(ALICE));
    expect(result.current).toBe("wh-a");

    await act(async () => useAuthStore.getState().logout());
    expect(result.current).toBeNull();
  });

  describe("a warehouse-scoped user (docs 00 phạm vi WAREHOUSE)", () => {
    const BDG = { id: "wh-bdg", prefix: "BDG" };
    const HNI = { id: "wh-hni", prefix: "HNI" };

    it("has no working warehouse until one is chosen, and offers the assigned ones", async () => {
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "WAREHOUSE", warehouses: [BDG, HNI] });

      const { result } = await render(() => useWorkingWarehouse());

      expect(result.current.status).toBe("choose");
      expect(result.current.warehouseId).toBeNull();
      expect(result.current.choices.map((c) => c.id)).toEqual(["wh-bdg", "wh-hni"]);
    });

    it("keeps a chosen warehouse that is assigned", async () => {
      useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-hni");
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "WAREHOUSE", warehouses: [BDG, HNI] });

      const { result } = await render(() => useWorkingWarehouseId());

      expect(result.current).toBe("wh-hni");
    });

    it("asks again for a chosen warehouse that is no longer assigned", async () => {
      useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-other");
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "WAREHOUSE", warehouses: [BDG] });

      const { result } = await render(() => useWorkingWarehouse());

      expect(result.current.status).toBe("choose");
      expect(result.current.warehouseId).toBeNull();
    });

    it("names the assigned warehouses from the warehouse list once it is loaded", async () => {
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "WAREHOUSE", warehouses: [BDG] }, [WAREHOUSE_PERMISSIONS.read]);
      client.setQueryData(warehouseOptionKeys.active(), [
        option("wh-bdg", "BDG", "Kho Bình Dương"),
      ]);

      const { result } = await render(() => useWorkingWarehouse());

      expect(result.current.choices).toEqual([
        { id: "wh-bdg", code: "BDG", label: "BDG · Kho Bình Dương" },
      ]);
    });
  });

  describe("a user who may read the warehouse list", () => {
    it("chooses among the active warehouses and asks again for one no longer active", async () => {
      useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-closed");
      signIn(ALICE);
      seedScope(ALICE, { dataScope: "ALL" }, [WAREHOUSE_PERMISSIONS.read]);
      client.setQueryData(warehouseOptionKeys.active(), [
        option("wh-a", "HCM", "Kho Hồ Chí Minh"),
        option("wh-b", "HNI", "Kho Hà Nội"),
      ]);

      const { result } = await render(() => useWorkingWarehouse());

      expect(result.current.status).toBe("choose");
      expect(result.current.choices).toEqual([
        { id: "wh-a", code: "HCM", label: "HCM · Kho Hồ Chí Minh" },
        { id: "wh-b", code: "HNI", label: "HNI · Kho Hà Nội" },
      ]);

      await act(async () => useAppStore.getState().setDefaultWarehouse(ALICE.userId, "wh-b"));
      expect(result.current.status).toBe("ready");
      expect(result.current.warehouseId).toBe("wh-b");
    });
  });
});

describe("resolveWorkingWarehouse", () => {
  const base = {
    userId: "u-alice",
    stored: null,
    assigned: { scope: "all" as const, warehouses: [], isLoading: false },
    options: null,
  };

  it("does not hold the app back when there is no list to choose from, nor filter by a stale choice", () => {
    expect(resolveWorkingWarehouse({ ...base, stored: "wh-x" })).toMatchObject({
      status: "free",
      warehouseId: null,
    });
  });

  it("waits for the permissions and for the list", () => {
    expect(
      resolveWorkingWarehouse({ ...base, assigned: { ...base.assigned, isLoading: true } }).status,
    ).toBe("pending");
    expect(
      resolveWorkingWarehouse({
        ...base,
        options: { data: undefined, isLoading: true, isError: false },
      }).status,
    ).toBe("pending");
  });

  it("reports a list that failed to load with nothing to show", () => {
    expect(
      resolveWorkingWarehouse({
        ...base,
        options: { data: undefined, isLoading: false, isError: true },
      }).status,
    ).toBe("error");
  });

  it("offers no choice to an assigned user whose warehouses are all inactive", () => {
    const result = resolveWorkingWarehouse({
      ...base,
      assigned: {
        scope: "restricted",
        warehouses: [{ id: "wh-a", prefix: "A" }],
        isLoading: false,
      },
      options: { data: [], isLoading: false, isError: false },
    });
    expect(result).toMatchObject({ status: "choose", choices: [] });
  });
});
