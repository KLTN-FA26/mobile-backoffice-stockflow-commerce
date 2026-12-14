/**
 * P4 (owner, 11/12/2026 q1): the driver's tab "Chuyến của tôi". Who sees which tab is decided by permission codes only — never by
 * a role name. The permission sets go through the real permission query (`GET /identity/me/permissions` at the HTTP layer).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { getMockContext, renderRouter } from "expo-router/testing-library";

import {
  DRIVER_TRIP_LABELS,
  MOBILE_LABELS,
  MOBILE_ROUTES,
  MOBILE_STORAGE_KEYS,
} from "@/constants/mobile";
import { PERMISSION_QUERY } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { fetchMe } from "@/lib/auth/auth-api";
import { useAuthStore } from "@/lib/auth/auth-store";
import { persistSession } from "@/lib/auth/token-store";
import { kv } from "@/lib/platform/storage";

import { useNavVisibility } from "../use-nav-visibility";

import type { AuthUser } from "@/lib/auth/auth-store";
import type { ReactNode } from "react";

jest.mock("@/lib/config", () => ({
  APP_CONFIG: { ok: true, apiUrl: "https://api.test/api/v1" },
}));
jest.mock("@/lib/auth/auth-api", () => ({
  loginRequest: jest.fn(),
  fetchMe: jest.fn(),
  logoutRequest: jest.fn(),
}));

const http = new MockAdapter(api);
const APP_DIR = "./app";
const HOUR_MS = 3_600_000;
const PRELOAD_TIMEOUT_MS = 120_000;

// BE seed codes written out: a gate reading the wrong constant fails here instead of agreeing with itself.
const DRIVER_CODES = ["driver-trips:VIEW_PAGE", "driver-trips:READ", "driver-trips:UPDATE"];
const WAREHOUSE_CODES = ["fulfillment-pick-lists:VIEW_PAGE", "fulfillment-pick-lists:READ"];

const USER: AuthUser = {
  userId: "u-driver",
  username: "taixe",
  email: "taixe@stockflow.vn",
  fullName: "Tài xế A",
  status: "ACTIVE",
  roles: ["DRIVER"],
  lastLoginAt: null,
  mustChangePassword: false,
};

/** `roles` is what `/me/permissions` names; the gate must not read it. */
function grant(permissions: readonly string[], roles: readonly string[] = []) {
  http.onGet(PERMISSION_QUERY.path).reply(200, {
    success: true,
    data: { roles, permissions, dataScope: "OWN" },
  });
}

function makeWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

async function visibility() {
  const view = await renderHook(useNavVisibility, { wrapper: makeWrapper() });
  await waitFor(() => expect(view.result.current.status).toBe("ready"));
  return view.result.current;
}

beforeEach(() => {
  http.reset();
  jest.mocked(fetchMe).mockReset().mockResolvedValue(USER);
});

describe("useNavVisibility — tabs by permission code (P4)", () => {
  beforeEach(() => {
    useAuthStore.getState().login(USER, Date.now() + HOUR_MS);
  });

  it("driver codes only: Chuyến của tôi (+ Tài khoản), no work tabs, the app starts on the driver tab", async () => {
    grant(DRIVER_CODES);
    const nav = await visibility();
    expect(nav.tabs).toEqual({ work: false, driver: true });
    expect(nav.firstVisibleHref).toBe(MOBILE_ROUTES.hubs.driver);
  });

  it("warehouse codes only: the work tabs as before, no driver tab", async () => {
    grant(WAREHOUSE_CODES);
    const nav = await visibility();
    expect(nav.tabs).toEqual({ work: true, driver: false });
    expect(nav.firstVisibleHref).toBe(MOBILE_ROUTES.hubs.home);
  });

  it("warehouse codes + driver-trips:VIEW_PAGE: keeps the work tabs and gains the driver tab", async () => {
    grant([...WAREHOUSE_CODES, "driver-trips:VIEW_PAGE"]);
    const nav = await visibility();
    expect(nav.tabs).toEqual({ work: true, driver: true });
    expect(nav.firstVisibleHref).toBe(MOBILE_ROUTES.hubs.home);
  });

  it("the driver tab needs VIEW_PAGE itself: READ / UPDATE alone do not open it", async () => {
    grant(["driver-trips:READ", "driver-trips:UPDATE"]);
    const nav = await visibility();
    expect(nav.tabs).toEqual({ work: true, driver: false });
    expect(nav.firstVisibleHref).toBe(MOBILE_ROUTES.hubs.home);
  });

  // No role-name gating: the DRIVER role without the codes opens nothing; the codes without the role open the tab.
  it("reads permission codes, never role names", async () => {
    grant(WAREHOUSE_CODES, ["DRIVER"]);
    expect((await visibility()).tabs.driver).toBe(false);
    grant(DRIVER_CODES, ["WAREHOUSE_STAFF"]);
    expect((await visibility()).tabs).toEqual({ work: false, driver: true });
  });

  it("while the permissions are unknown the work tabs stay and the driver tab waits", async () => {
    http.onGet(PERMISSION_QUERY.path).reply(() => new Promise(() => undefined));
    const { result } = await renderHook(useNavVisibility, { wrapper: makeWrapper() });
    expect(result.current.status).toBe("pending");
    expect(result.current.tabs).toEqual({ work: true, driver: false });
  });
});

describe("the tab bar of a driver-only account (real app tree)", () => {
  beforeAll(() => {
    const routes = getMockContext(APP_DIR);
    for (const key of routes.keys()) routes(key);
  }, PRELOAD_TIMEOUT_MS);

  it("opens on Chuyến của tôi with only that tab and Tài khoản", async () => {
    grant(DRIVER_CODES);
    http.onGet("/driver/trips").reply(200, []);
    await persistSession({ accessToken: "tok-stored", expiresAt: Date.now() + 8 * HOUR_MS });
    kv.set(MOBILE_STORAGE_KEYS.sessionOwner, USER.userId);
    const app = await renderRouter(APP_DIR, { initialUrl: MOBILE_ROUTES.start });

    expect(await screen.findByText(DRIVER_TRIP_LABELS.empty.current)).toBeOnTheScreen();
    await act(async () => undefined);
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.driver);
    expect(screen.getByRole("button", { name: DRIVER_TRIP_LABELS.tab })).toBeSelected();
    expect(screen.getByRole("button", { name: MOBILE_LABELS.tabs.account })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: MOBILE_LABELS.tabs.functions })).toBeNull();
    expect(screen.queryByRole("button", { name: MOBILE_LABELS.tabs.myWork })).toBeNull();
  });
});
