/**
 * Tabs, hubs and route stubs under the real `app/` tree. The backend is the only stand-in: auth-api
 * for the session, and `GET /identity/me/permissions` at the HTTP layer for the permission sets, so
 * the permission query, its parsing and its error mapping all run for real.
 */
import { NetInfoStateType, useNetInfo } from "@react-native-community/netinfo";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  render,
  renderHook,
  screen,
  userEvent,
  waitFor,
  within,
} from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router } from "expo-router";
import { BottomTabBarHeightContext } from "expo-router/js-tabs";
import { getMockContext, renderRouter } from "expo-router/testing-library";
import { DeviceEventEmitter } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { UI_LABELS } from "@/constants";
import { INVENTORY_LABELS } from "@/constants/inventory";
import { MOBILE_LABELS, MOBILE_ROUTES, MOBILE_STORAGE_KEYS } from "@/constants/mobile";
import { PERMISSION_QUERY, PERMISSION_UI } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { fetchMe } from "@/lib/auth/auth-api";
import { useAuthStore } from "@/lib/auth/auth-store";
import { persistSession } from "@/lib/auth/token-store";
import { kv } from "@/lib/platform/storage";
import { COLOR_TOKENS } from "@/lib/tokens";

import { BOTTOM_ACTION_BAR_TEST_ID, BottomActionBar } from "../BottomActionBar";
import { FLOATING_TAB_BAR_TEST_ID, TAB_ITEM_SIZE } from "../FloatingTabBar";
import { GLASS_BACKDROP_TEST_ID } from "../GlassBackdrop";
import { HUB_COLUMNS, HUB_ROW_TEST_ID, HUB_TILE_TEST_ID } from "../HubMenu";
import { HUB_SQUARE_TEST_ID, HUB_TILE_LABEL_MIN_HEIGHT, HUB_TILE_LABEL_TEST_ID } from "../HubTile";
import { RouteErrorBoundary } from "../RouteErrorBoundary";
import { SCREEN_BACKDROP_TEST_ID } from "../ScreenBackdrop";
import { ScreenHeader } from "../ScreenHeader";
import { NAV_GROUPS } from "../nav-config";
import { useTabScreenOptions } from "../tab-bar";
import { canSeeNavItem, useNavVisibility } from "../use-nav-visibility";

import type { AuthUser } from "@/lib/auth/auth-store";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ReactNode } from "react";

jest.mock("@/lib/config", () => ({
  APP_CONFIG: { ok: true, apiUrl: "https://api.test/api/v1" },
}));
jest.mock("@/lib/auth/auth-api", () => ({
  loginRequest: jest.fn(),
  fetchMe: jest.fn(),
  logoutRequest: jest.fn(),
}));

const me = jest.mocked(fetchMe);
const http = new MockAdapter(api);

const APP_DIR = "./app";
const HOUR_MS = 3_600_000;
/** Loading (and, on a cold Jest cache, transforming) every route module and the navigators. */
const PRELOAD_TIMEOUT_MS = 120_000;
/** The permission query retries a 5xx twice (1 s, then 2 s) before it reports the error. */
const PERMISSION_RETRIES_MS = 5_000;
const ALICE: AuthUser = {
  userId: "u-alice",
  username: "alice",
  email: "alice@stockflow.vn",
  fullName: "Alice Nguyễn",
  status: "ACTIVE",
  roles: ["WAREHOUSE_STAFF"],
  lastLoginAt: null,
  mustChangePassword: false,
};

// BE seed codes, written out (web `mock-user-grants.ts`): a nav item reading the wrong constant
// fails here instead of agreeing with itself.
const WAREHOUSE_STAFF = [
  "procurement-goods-receipts:VIEW_PAGE",
  "fulfillment-pick-lists:VIEW_PAGE",
  "fulfillment-packages:VIEW_PAGE",
  "fulfillment-picking:READ",
  "fulfillment-shipments:VIEW_PAGE",
  "inventory-stock-items:READ",
  "inventory-stock-items:UPDATE",
  "warehouse-putaway-tasks:VIEW_PAGE",
];
const ORDER_COORDINATOR = [...WAREHOUSE_STAFF, "sales-orders:VIEW_PAGE"];
const NO_FULFILLMENT = ["procurement-goods-receipts:VIEW_PAGE", "inventory-stock-items:READ"];
const EVERY_NAV_CODE = NAV_GROUPS.flatMap(({ items }) =>
  items.flatMap((item) => [
    ...(item.permission ? [item.permission] : []),
    ...(item.anyPermission ?? []),
  ]),
);

const permissionsBody = (permissions: readonly string[]) => ({
  success: true,
  data: { roles: [], permissions, dataScope: "WAREHOUSE" },
});

function grant(permissions: readonly string[]) {
  http.onGet(PERMISSION_QUERY.path).reply(200, permissionsBody(permissions));
}

function authorizationUnavailable() {
  http.onGet(PERMISSION_QUERY.path).reply(503, {
    success: false,
    errorCode: "AUTHORIZATION_UNAVAILABLE",
    message: "Authorization unavailable",
  });
}

/** Holds the permissions response back until the test releases it with `permissions`. */
function holdPermissions() {
  let release: (permissions: readonly string[]) => void = () => undefined;
  http.onGet(PERMISSION_QUERY.path).reply(
    () =>
      new Promise((resolve) => {
        release = (permissions) => resolve([200, permissionsBody(permissions)]);
      }),
  );
  return (permissions: readonly string[]) => release(permissions);
}

async function openApp(initialUrl: string = MOBILE_ROUTES.start) {
  const app = await renderRouter(APP_DIR, { initialUrl });
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  return { app, user };
}

async function openSignedIn(initialUrl: string = MOBILE_ROUTES.start) {
  // A session a previous run left: the token in SecureStore and its owner in the kv-store.
  await persistSession({ accessToken: "tok-stored", expiresAt: Date.now() + 8 * HOUR_MS });
  kv.set(MOBILE_STORAGE_KEYS.sessionOwner, ALICE.userId);
  return openApp(initialUrl);
}

const tabButton = (label: string) => screen.queryByRole("button", { name: label });
const hubHeader = (title: string) => screen.findByRole("header", { name: title });

// Expo Router requires the route modules lazily, during the first render. Load them up front so
// that cost does not count against the first test's timeout.
beforeAll(() => {
  const routes = getMockContext(APP_DIR);
  for (const key of routes.keys()) routes(key);
}, PRELOAD_TIMEOUT_MS);

beforeEach(() => {
  http.reset();
  me.mockReset().mockResolvedValue(ALICE);
});

afterEach(() => {
  jest.useRealTimers();
  focusManager.setFocused(undefined);
});

describe("three-tab shell", () => {
  it("opens on Chức năng with the three groups, then switches tabs", async () => {
    grant(WAREHOUSE_STAFF);
    const { app, user } = await openSignedIn();

    expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
    for (const group of NAV_GROUPS) expect(screen.getByText(group.title)).toBeOnTheScreen();

    const mine = tabButton(MOBILE_LABELS.tabs.myWork);
    expect(mine).toBeOnTheScreen();
    if (mine) await user.press(mine);
    expect(await hubHeader(MOBILE_LABELS.tabs.myWork)).toBeOnTheScreen();
  });
});
