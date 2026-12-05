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

describe("start route", () => {
  it("signed-out start redirects to login", async () => {
    const { app } = await openApp();

    expect(await screen.findByLabelText(MOBILE_LABELS.login.username)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.login);
    expect(http.history.get).toHaveLength(0);
  });

  it("start waits for permissions then opens Chức năng", async () => {
    const release = holdPermissions();
    const { app } = await openSignedIn();

    expect(await screen.findByLabelText(MOBILE_LABELS.loading)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.start);

    await act(async () => release(WAREHOUSE_STAFF));

    expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
  });
});

// Owner MOB-TAB-0303: three tabs — Chức năng (default), Việc của tôi, Tài khoản. The three groups
// are sections of Chức năng, one search over every item.
describe("three-tab shell", () => {
  it("opens on Chức năng, with the three tabs and the three groups as sections", async () => {
    grant(WAREHOUSE_STAFF);
    const { app } = await openSignedIn();

    expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
    expect(tabButton(MOBILE_LABELS.tabs.functions)).toBeSelected();
    expect(tabButton(MOBILE_LABELS.tabs.myWork)).toBeOnTheScreen();
    expect(tabButton(MOBILE_LABELS.tabs.account)).toBeOnTheScreen();
    for (const group of NAV_GROUPS) {
      expect(screen.getByRole("header", { name: group.title })).toBeOnTheScreen();
    }
  });

  it("lists the groups' items in NAV_GROUPS order on the one screen", async () => {
    grant(EVERY_NAV_CODE);
    await openSignedIn();
    await hubHeader(MOBILE_LABELS.tabs.functions);

    const expected = NAV_GROUPS.flatMap((group) => group.items.map((item) => item.label));
    await waitFor(() =>
      expect(
        screen.getAllByTestId(HUB_TILE_TEST_ID).map((tile) => tile.props.accessibilityLabel),
      ).toEqual(expected),
    );
  });

  it("switches between the three tabs", async () => {
    grant(WAREHOUSE_STAFF);
    const { user } = await openSignedIn();
    await hubHeader(MOBILE_LABELS.tabs.functions);

    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.tabs.myWork }));
    expect(await hubHeader(MOBILE_LABELS.tabs.myWork)).toBeOnTheScreen();
    expect(tabButton(MOBILE_LABELS.tabs.myWork)).toBeSelected();

    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.tabs.account }));
    expect(tabButton(MOBILE_LABELS.tabs.account)).toBeSelected();

    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.tabs.functions }));
    expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
  });
});

// Both work tabs share every screen below their root (`(functions,my-work)`): a screen opens inside
// the tab that asked, so back returns there.
describe("back from a shared screen", () => {
  it("from Việc của tôi returns to Việc của tôi, from Chức năng to Chức năng", async () => {
    grant(WAREHOUSE_STAFF);
    const { app, user } = await openSignedIn();
    await hubHeader(MOBILE_LABELS.tabs.functions);

    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.tabs.myWork }));
    await hubHeader(MOBILE_LABELS.tabs.myWork);
    await act(async () => router.navigate(MOBILE_ROUTES.inMyWork(MOBILE_ROUTES.slotting)));
    expect(app.getPathname()).toBe(MOBILE_ROUTES.slotting);
    expect(app.getSegments()).toContain("(my-work)");
    await user.press(await screen.findByRole("button", { name: UI_LABELS.shell.navBack }));
    expect(await hubHeader(MOBILE_LABELS.tabs.myWork)).toBeOnTheScreen();
    expect(tabButton(MOBILE_LABELS.tabs.myWork)).toBeSelected();

    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.tabs.functions }));
    await act(async () => router.navigate(MOBILE_ROUTES.slotting));
    await user.press(await screen.findByRole("button", { name: UI_LABELS.shell.navBack }));
    expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
    expect(tabButton(MOBILE_LABELS.tabs.functions)).toBeSelected();
  });

  // Owner, 2026-12-06: the bar sat over lists' FABs and last rows — only a tab's root shows it
  it("shows the tab bar on a tab's root only, not on a screen opened from it", async () => {
    grant(WAREHOUSE_STAFF);
    const { user } = await openSignedIn();
    await hubHeader(MOBILE_LABELS.tabs.functions);
    expect(screen.getByTestId(FLOATING_TAB_BAR_TEST_ID)).toBeOnTheScreen();

    await act(async () => router.navigate(MOBILE_ROUTES.slotting));
    await screen.findByRole("button", { name: UI_LABELS.shell.navBack });
    expect(screen.queryByTestId(FLOATING_TAB_BAR_TEST_ID)).toBeNull();

    await user.press(screen.getByRole("button", { name: UI_LABELS.shell.navBack }));
    await hubHeader(MOBILE_LABELS.tabs.functions);
    expect(screen.getByTestId(FLOATING_TAB_BAR_TEST_ID)).toBeOnTheScreen();
  });

  it("a deep link into a screen has the Chức năng root under it", async () => {
    grant(WAREHOUSE_STAFF);
    const { app, user } = await openSignedIn(MOBILE_ROUTES.slotting);

    await user.press(await screen.findByRole("button", { name: UI_LABELS.shell.navBack }));
    expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
  });
});

describe("Chức năng by permission", () => {
  it("warehouse staff sees receipts, picking and packing but no orders", async () => {
    grant(WAREHOUSE_STAFF);
    const { app } = await openSignedIn();

    expect(await screen.findByText(UI_LABELS.receipt.pageTitle)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
    expect(screen.getByText(UI_LABELS.fulfillment.pickingTitle)).toBeOnTheScreen();
    expect(screen.getByText(UI_LABELS.fulfillment.packingTitle)).toBeOnTheScreen();
    expect(screen.queryByText(UI_LABELS.order.pageTitle)).toBeNull();
  });

  // Owner, 2026-11-30 (second reference shot): a brand header greets the worker, a search sits on
  // its edge, then the items as coloured icon squares, four to a row
  it("greets the signed-in worker on a brand header and searches the hub's items", async () => {
    grant([...WAREHOUSE_STAFF, "warehouse-putaway-trips:VIEW_PAGE"]);
    const { user } = await openSignedIn(MOBILE_ROUTES.hubs.home);
    await screen.findByRole("button", { name: MOBILE_LABELS.nav.putawayTrip });

    expect(screen.getByText(MOBILE_LABELS.hub.greeting)).toBeOnTheScreen();
    // Owner, 2026-11-30: the sign-in screen's dots and blurred glows inside the app too
    expect(
      screen.getAllByTestId(SCREEN_BACKDROP_TEST_ID, { includeHiddenElements: true }).length,
    ).toBeGreaterThan(0);
    // Owner, 2026-11-30: the app's logo and name on every hub
    expect(screen.getByRole("image", { name: MOBILE_LABELS.appName })).toBeOnTheScreen();
    expect(screen.getByText(MOBILE_LABELS.appName)).toBeOnTheScreen();
    expect(screen.getByText(ALICE.fullName ?? "")).toBeOnTheScreen();
    const rows = screen.getAllByTestId(HUB_ROW_TEST_ID);
    expect(within(rows[0]).getAllByTestId(HUB_TILE_TEST_ID)).toHaveLength(HUB_COLUMNS);

    // One search over every item of every group; a section with no match is left out.
    await user.type(screen.getByRole("search"), "cat tung");
    expect(screen.getByRole("button", { name: MOBILE_LABELS.nav.putawayOne })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: MOBILE_LABELS.nav.putawayTrip })).toBeNull();
    expect(screen.getByRole("header", { name: MOBILE_LABELS.tabs.inbound })).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: MOBILE_LABELS.tabs.warehouse })).toBeNull();
    expect(screen.queryByRole("header", { name: MOBILE_LABELS.tabs.fulfillment })).toBeNull();

    await user.clear(screen.getByRole("search"));
    await user.type(screen.getByRole("search"), "zzz");
    expect(screen.getByText(MOBILE_LABELS.hub.noMatch)).toBeOnTheScreen();
  });

  // Owner, 2026-11-30: putting away by trip and one carton at a time are two hub items, trip first
  it("shows putaway by trip and one carton at a time as two items, each by its own code", async () => {
    grant([...WAREHOUSE_STAFF, "warehouse-putaway-trips:VIEW_PAGE"]);
    await openSignedIn(MOBILE_ROUTES.hubs.home);

    const byTrip = await screen.findByRole("button", { name: MOBILE_LABELS.nav.putawayTrip });
    const oneCarton = screen.getByRole("button", { name: MOBILE_LABELS.nav.putawayOne });
    const labels = screen.getAllByRole("button").map((node) => node.props.accessibilityLabel);
    expect(labels.indexOf(MOBILE_LABELS.nav.putawayTrip)).toBeLessThan(
      labels.indexOf(MOBILE_LABELS.nav.putawayOne),
    );
    expect(byTrip).toBeOnTheScreen();
    expect(oneCarton).toBeOnTheScreen();
  });

  it("hides putaway by trip without the trip code", async () => {
    grant(WAREHOUSE_STAFF);
    await openSignedIn(MOBILE_ROUTES.hubs.home);

    expect(
      await screen.findByRole("button", { name: MOBILE_LABELS.nav.putawayOne }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: MOBILE_LABELS.nav.putawayTrip })).toBeNull();
  });

  it("order coordinator sees orders", async () => {
    grant(ORDER_COORDINATOR);
    await openSignedIn(MOBILE_ROUTES.hubs.home);

    expect(await screen.findByText(UI_LABELS.order.pageTitle)).toBeOnTheScreen();
    expect(screen.getByText(UI_LABELS.fulfillment.pickingTitle)).toBeOnTheScreen();
  });

  it("user without any fulfillment code gets no Thực hiện đơn section, and the three tabs stay", async () => {
    grant(NO_FULFILLMENT);
    const { app } = await openSignedIn();

    expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
    expect(screen.getByRole("header", { name: MOBILE_LABELS.tabs.inbound })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: MOBILE_LABELS.tabs.warehouse })).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: MOBILE_LABELS.tabs.fulfillment })).toBeNull();
    for (const label of [
      MOBILE_LABELS.tabs.functions,
      MOBILE_LABELS.tabs.myWork,
      MOBILE_LABELS.tabs.account,
    ]) {
      expect(tabButton(label)).toBeOnTheScreen();
    }
  });

  it("inventory overview visible with reservation read only", async () => {
    grant(["inventory-reservations:READ"]);
    await openSignedIn(MOBILE_ROUTES.hubs.home);

    expect(await screen.findByText(INVENTORY_LABELS.overviewTitle)).toBeOnTheScreen();
    // Codes this user lacks hide their items; items without a code stay.
    expect(screen.queryByText(UI_LABELS.inventoryItem.title)).toBeNull();
    expect(screen.getByText(MOBILE_LABELS.nav.slotting)).toBeOnTheScreen();
  });

  it("hub rows are named by the item alone, the tag and English tooltip read as the hint", async () => {
    grant(WAREHOUSE_STAFF);
    await openSignedIn(MOBILE_ROUTES.hubs.home);

    const slotting = await screen.findByRole("button", {
      name: MOBILE_LABELS.nav.slotting,
    });
    expect(slotting).toHaveProp(
      "accessibilityHint",
      `${MOBILE_LABELS.comingSoonTag}. ${MOBILE_LABELS.nav.tooltips.slotting}`,
    );
    expect(screen.getByRole("button", { name: INVENTORY_LABELS.overviewTitle })).toHaveProp(
      "accessibilityHint",
      MOBILE_LABELS.nav.tooltips.inventory,
    );
  });

  // Owner, 2026-11-30 (reference shot): the hub is a grid of tiles, three to a row; the English
  // tooltip is read as the hint only, no second line on the tile
  it("lays the hub out as tiles, four to a row, without the tooltip line", async () => {
    grant(WAREHOUSE_STAFF);
    await openSignedIn(MOBILE_ROUTES.hubs.home);

    const overview = await screen.findByRole("button", { name: INVENTORY_LABELS.overviewTitle });
    expect(overview).toHaveProp("testID", HUB_TILE_TEST_ID);
    // Chips line up across a row whether a name takes one line or two: content from the top, the
    // name in a box two lines tall.
    expect(overview.props.className).toContain("justify-start");
    // Every tile one width, a long name or not (web flex items otherwise grow to their text).
    expect(overview.props.className).toEqual(expect.stringContaining("basis-0"));
    expect(overview.props.className).toEqual(expect.stringContaining("min-w-0"));
    expect(within(overview).getByTestId(HUB_TILE_LABEL_TEST_ID)).toHaveStyle({
      minHeight: HUB_TILE_LABEL_MIN_HEIGHT,
    });
    const rows = screen.getAllByTestId(HUB_ROW_TEST_ID);
    for (const row of rows) {
      expect(within(row).getAllByTestId(HUB_TILE_TEST_ID).length).toBeLessThanOrEqual(HUB_COLUMNS);
    }
    expect(screen.queryByText(MOBILE_LABELS.nav.tooltips.inventory)).toBeNull();
    // Owner, 2026-11-30: brighter colours — the squares take the bright dot-* tones
    expect(within(overview).getByTestId(HUB_SQUARE_TEST_ID).props.className).toMatch(/bg-dot-/);
  });

  // Owner, 2026-11-30 (reference shot): a floating pill tab bar — the open tab is a blue pill with
  // its name, the others show their icon only (still named for screen readers)
  // Owner, 2026-11-30: every screen sits on its own opaque dotted backdrop (a pre-blurred image), so a
  // screen pushed on top hides the one under it instead of showing through the glass
  it("gives every signed-in screen its own opaque dotted backdrop", async () => {
    grant(WAREHOUSE_STAFF);
    await openSignedIn(MOBILE_ROUTES.receipts.list);
    await screen.findByRole("header", { name: UI_LABELS.receipt.pageTitle });

    const backdrops = screen.getAllByTestId(SCREEN_BACKDROP_TEST_ID, {
      includeHiddenElements: true,
    });
    expect(backdrops.length).toBeGreaterThan(0);
    for (const backdrop of backdrops) expect(backdrop.props.className).toContain("bg-bg-base");
    // No live blur inside the app: the image is blurred already
    expect(
      screen.queryAllByTestId(GLASS_BACKDROP_TEST_ID, { includeHiddenElements: true }),
    ).toHaveLength(0);
  });

  // Owner, 2026-12-03: the tab bar is icons only — no visible text, not even on the open tab. The open tab
  // is the green circle; every tab is named for screen readers and at least 44 pt.
  it("draws the tab bar as icons only, the open tab as a green circle, every tab named", async () => {
    grant(WAREHOUSE_STAFF);
    await openSignedIn(MOBILE_ROUTES.hubs.home);
    await hubHeader(MOBILE_LABELS.tabs.functions);

    const bar = screen.getByTestId(FLOATING_TAB_BAR_TEST_ID);
    const labels = [
      MOBILE_LABELS.tabs.functions,
      MOBILE_LABELS.tabs.myWork,
      MOBILE_LABELS.tabs.account,
    ];
    for (const label of labels) {
      expect(within(bar).queryByText(label)).toBeNull();
      const tab = tabButton(label);
      expect(tab).toBeOnTheScreen();
      expect(tab).toHaveStyle({ width: TAB_ITEM_SIZE, height: TAB_ITEM_SIZE });
    }
    expect(TAB_ITEM_SIZE).toBeGreaterThanOrEqual(44);
    expect(tabButton(MOBILE_LABELS.tabs.functions)).toBeSelected();
    expect(tabButton(MOBILE_LABELS.tabs.functions)?.props.className).toContain("bg-positive");
    expect(tabButton(MOBILE_LABELS.tabs.myWork)).not.toBeSelected();
    expect(tabButton(MOBILE_LABELS.tabs.myWork)?.props.className).not.toContain("bg-positive");
  });

  // Owner, 2026-11-30: no "Đang phát triển" tag on the tile; it stays grey and the hint says so
  it("coming soon items show no tag on the tile, only in the hint", async () => {
    grant(WAREHOUSE_STAFF);
    await openSignedIn(MOBILE_ROUTES.hubs.home);

    const slotting = await screen.findByRole("button", { name: MOBILE_LABELS.nav.slotting });
    expect(slotting).not.toHaveTextContent(MOBILE_LABELS.comingSoonTag, { exact: false });
    expect(screen.queryByText(MOBILE_LABELS.comingSoonTag)).toBeNull();
    expect(slotting.props.accessibilityHint).toContain(MOBILE_LABELS.comingSoonTag);
  });

  it("hub shows permissions error with retry", async () => {
    authorizationUnavailable();
    const { user } = await openSignedIn(MOBILE_ROUTES.hubs.home);

    expect(
      await screen.findByText(
        UI_LABELS.loadError.permissionsTitle,
        {},
        { timeout: PERMISSION_RETRIES_MS },
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(PERMISSION_UI.deniedTitle)).toBeNull();
    // Not knowing the permissions hides no tab.
    for (const label of [MOBILE_LABELS.tabs.myWork, MOBILE_LABELS.tabs.account]) {
      expect(tabButton(label)).toBeOnTheScreen();
    }

    const release = holdPermissions();
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.retry }));
    // Asking again: the error stays, its retry spins and cannot be pressed twice.
    expect(screen.getByRole("button", { name: MOBILE_LABELS.retry })).toBeBusy();
    expect(screen.getByRole("button", { name: MOBILE_LABELS.retry })).toBeDisabled();

    await act(async () => release(WAREHOUSE_STAFF));
    expect(await screen.findByText(UI_LABELS.receipt.pageTitle)).toBeOnTheScreen();
    expect(screen.queryByText(UI_LABELS.loadError.permissionsTitle)).toBeNull();
  });

  it("failed permissions refetch keeps the last known nav", async () => {
    grant(NO_FULFILLMENT);
    const { app } = await openSignedIn(MOBILE_ROUTES.hubs.home);
    expect(await screen.findByText(UI_LABELS.receipt.pageTitle)).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: MOBILE_LABELS.tabs.fulfillment })).toBeNull();
    const loads = http.history.get.length;

    // Back in the foreground the grants are asked for again ("always"), and this time the
    // server cannot answer: the refetch and its two retries fail.
    authorizationUnavailable();
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await act(() => jest.advanceTimersByTimeAsync(PERMISSION_RETRIES_MS));
    expect(http.history.get.length - loads).toBe(3);

    // The last known grants still drive the nav: no error copy, no section coming back.
    expect(screen.queryByText(UI_LABELS.loadError.permissionsTitle)).toBeNull();
    expect(screen.getByText(UI_LABELS.receipt.pageTitle)).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: MOBILE_LABELS.tabs.fulfillment })).toBeNull();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
  });

  it("pending permissions keep all tabs, then a group with nothing left drops out", async () => {
    const release = holdPermissions();
    const { app } = await openSignedIn(MOBILE_ROUTES.hubs.home);

    expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
    expect(screen.getByLabelText(MOBILE_LABELS.loading)).toBeOnTheScreen();
    for (const label of [
      MOBILE_LABELS.tabs.functions,
      MOBILE_LABELS.tabs.myWork,
      MOBILE_LABELS.tabs.account,
    ]) {
      expect(tabButton(label)).toBeOnTheScreen();
    }

    // Once known, a group with nothing left is no section; the screen and the tabs stay.
    await act(async () => release(NO_FULFILLMENT));

    expect(await screen.findByText(UI_LABELS.receipt.pageTitle)).toBeOnTheScreen();
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
    expect(screen.queryByRole("header", { name: MOBILE_LABELS.tabs.fulfillment })).toBeNull();
    expect(tabButton(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();
  });
});

describe("hub items and route stubs", () => {
  it("a hub item opens its screen, and back returns to the hub", async () => {
    grant(WAREHOUSE_STAFF);
    const { app, user } = await openSignedIn(MOBILE_ROUTES.hubs.home);

    await user.press(await screen.findByText(MOBILE_LABELS.nav.slotting));

    expect(app.getPathname()).toBe(MOBILE_ROUTES.slotting);
    expect(await screen.findByText(MOBILE_LABELS.comingSoonDescription)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: MOBILE_LABELS.nav.slotting })).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: UI_LABELS.shell.navBack }));
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);

    await user.press(await screen.findByText(UI_LABELS.receipt.pageTitle));

    // Ported: the real receipt list, under its own header.
    expect(app.getPathname()).toBe(MOBILE_ROUTES.receipts.list);
    expect(
      await screen.findByRole("header", { name: UI_LABELS.receipt.pageTitle }),
    ).toBeOnTheScreen();
  });

  it("a double tap on a hub item opens its screen once", async () => {
    grant(WAREHOUSE_STAFF);
    const { app, user } = await openSignedIn(MOBILE_ROUTES.hubs.home);
    const slotting = await screen.findByRole("button", {
      name: MOBILE_LABELS.nav.slotting,
    });

    await user.press(slotting);
    await user.press(slotting);
    expect(app.getPathname()).toBe(MOBILE_ROUTES.slotting);

    // One Back is home: the screen was not stacked twice.
    await user.press(screen.getByRole("button", { name: UI_LABELS.shell.navBack }));
    expect(app.getPathname()).toBe(MOBILE_ROUTES.hubs.home);
  });

  // One navigation per nav item: about 2.5 s on a quiet machine, so Jest's 5 s default runs out
  // under coverage instrumentation or on a loaded CI runner, and the loop grows with every nav item.
  const EVERY_ROUTE_TIMEOUT_MS = 30_000;
  const PORTED_ROUTES: ReadonlySet<string> = new Set([
    MOBILE_ROUTES.receipts.list,
    MOBILE_ROUTES.returns.list,
    MOBILE_ROUTES.putaway.list,
    MOBILE_ROUTES.putaway.myTrip,
    MOBILE_ROUTES.moves,
    MOBILE_ROUTES.inventory.movements,
    MOBILE_ROUTES.inventory.adjustments,
    MOBILE_ROUTES.inventory.overview,
    MOBILE_ROUTES.inventoryItems.list,
    MOBILE_ROUTES.picking.list,
    MOBILE_ROUTES.putBacks,
    MOBILE_ROUTES.packing.list,
    MOBILE_ROUTES.warehouseMap,
    MOBILE_ROUTES.inventory.cycleCounts,
    MOBILE_ROUTES.loads.list,
  ]);

  it(
    "every nav item has a route that shows its label",
    async () => {
      grant(EVERY_NAV_CODE);
      const { app } = await openSignedIn(MOBILE_ROUTES.hubs.home);
      expect(await hubHeader(MOBILE_LABELS.tabs.functions)).toBeOnTheScreen();

      for (const item of NAV_GROUPS.flatMap((group) => group.items)) {
        await act(async () => router.navigate(item.href));
        expect(app.getPathname()).toBe(item.href);
        // A ported module shows its real screen (its own title); the others the stub with the item's label.
        if (PORTED_ROUTES.has(item.href)) continue;
        expect(await screen.findByRole("header", { name: item.label })).toBeOnTheScreen();
        expect(
          screen.getByText(
            item.comingSoon
              ? MOBILE_LABELS.comingSoonDescription
              : MOBILE_LABELS.portPendingDescription,
          ),
        ).toBeOnTheScreen();
      }
    },
    EVERY_ROUTE_TIMEOUT_MS,
  );
});

describe("useNavVisibility", () => {
  /** One client per rendered hook, created once: a re-render must not start an empty cache. */
  function makeWrapper() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return function Wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
  }

  beforeEach(() => {
    useAuthStore.getState().login(ALICE, Date.now() + HOUR_MS);
  });

  const groupKeys = (result: { current: ReturnType<typeof useNavVisibility> }) =>
    result.current.groups.map(({ group }) => group.key);

  it("drops a group with nothing left and starts at the first remaining hub", async () => {
    grant(NO_FULFILLMENT);
    const { result } = await renderHook(useNavVisibility, { wrapper: makeWrapper() });

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(groupKeys(result)).toEqual(["inbound", "warehouse"]);
    expect(result.current.firstVisibleHref).toBe(MOBILE_ROUTES.hubs.home);
  });

  it("keeps every group while the permissions are pending or failed", async () => {
    holdPermissions();
    const pending = await renderHook(useNavVisibility, { wrapper: makeWrapper() });
    expect(pending.result.current.status).toBe("pending");
    expect(groupKeys(pending.result)).toEqual(["inbound", "warehouse", "fulfillment"]);
    expect(pending.result.current.firstVisibleHref).toBe(MOBILE_ROUTES.hubs.home);

    authorizationUnavailable();
    const failed = await renderHook(useNavVisibility, { wrapper: makeWrapper() });
    await waitFor(() => expect(failed.result.current.status).toBe("error"));
    expect(groupKeys(failed.result)).toEqual(["inbound", "warehouse", "fulfillment"]);
  });

  it("canSeeNavItem: no code shows, a code needs it, anyPermission needs one of them", () => {
    const can = (codes: readonly string[]) => (code: PermissionCode) => codes.includes(code);
    const items = NAV_GROUPS.flatMap((group) => group.items);
    const byLabel = (label: string) => items.find((item) => item.label === label);
    const slotting = byLabel(MOBILE_LABELS.nav.slotting);
    const orders = byLabel(UI_LABELS.order.pageTitle);
    const overview = byLabel(INVENTORY_LABELS.overviewTitle);
    if (!slotting || !orders || !overview) throw new Error("nav items missing");

    expect(canSeeNavItem(slotting, can([]))).toBe(true);
    expect(canSeeNavItem(orders, can([]))).toBe(false);
    expect(canSeeNavItem(orders, can(["sales-orders:VIEW_PAGE"]))).toBe(true);
    expect(canSeeNavItem(overview, can(["inventory-stock-items:READ"]))).toBe(true);
    expect(canSeeNavItem(overview, can(["inventory-reservations:READ"]))).toBe(true);
    // Alert READ alone does not open the overview (web BackofficeShell rule).
    expect(canSeeNavItem(overview, can(["inventory-alerts:READ"]))).toBe(false);
  });
});

describe("screen parts", () => {
  const WINDOW_METRICS = {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 47, right: 0, bottom: 34, left: 0 },
  };

  // Owner, 2026-11-30: while the worker types (keyboard up), the action bar steps aside, back once done
  it("bottom action bar hides while the keyboard is up", async () => {
    await render(
      <SafeAreaProvider initialMetrics={WINDOW_METRICS}>
        <BottomActionBar primary={{ label: "Xác nhận cất hàng", onPress: jest.fn() }} />
      </SafeAreaProvider>,
    );
    expect(screen.getByRole("button", { name: "Xác nhận cất hàng" })).toBeOnTheScreen();

    await act(async () => {
      DeviceEventEmitter.emit("keyboardDidShow", { endCoordinates: { height: 300 } });
    });
    expect(screen.queryByRole("button", { name: "Xác nhận cất hàng" })).toBeNull();

    await act(async () => {
      DeviceEventEmitter.emit("keyboardDidHide", { endCoordinates: { height: 0 } });
    });
    expect(screen.getByRole("button", { name: "Xác nhận cất hàng" })).toBeOnTheScreen();
  });

  it("bottom action bar shows disabled reason inline", async () => {
    const onPrimary = jest.fn();
    const onSecondary = jest.fn();
    const onMore = jest.fn();
    const reason = "Còn kiện chưa lên xe";
    await render(
      <SafeAreaProvider initialMetrics={WINDOW_METRICS}>
        <BottomActionBar
          primary={{ label: "Xác nhận bàn giao", onPress: onPrimary, disabled: true }}
          secondary={[{ label: "Huỷ chuyến", onPress: onSecondary, variant: "danger" }]}
          disabledReason={reason}
          more={{ label: "Thao tác khác", onPress: onMore }}
        />
      </SafeAreaProvider>,
    );
    const user = userEvent.setup();

    const primary = screen.getByRole("button", { name: "Xác nhận bàn giao" });
    expect(primary).toBeDisabled();
    expect(primary).toHaveProp("accessibilityHint", reason);
    expect(screen.getByText(reason)).toBeOnTheScreen();

    await user.press(primary);
    await user.press(screen.getByRole("button", { name: "Huỷ chuyến" }));
    await user.press(screen.getByRole("button", { name: "Thao tác khác" }));
    expect(onPrimary).not.toHaveBeenCalled();
    expect(onSecondary).toHaveBeenCalledTimes(1);
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it("bottom action bar shows no reason when none is given", async () => {
    await render(<BottomActionBar primary={{ label: "Lưu", onPress: jest.fn() }} />);

    expect(screen.getByRole("button", { name: "Lưu" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Lưu" })).not.toHaveProp(
      "accessibilityHint",
      expect.anything(),
    );
  });

  it("bottom action bar takes the bottom inset only without a tab bar below it", async () => {
    const bar = (
      <SafeAreaProvider initialMetrics={WINDOW_METRICS}>
        <BottomActionBar primary={{ label: "Lưu", onPress: jest.fn() }} />
      </SafeAreaProvider>
    );
    // A pushed screen without a tab bar: the bar clears the home indicator itself (12 + 34).
    const { rerender } = await render(bar);
    expect(screen.getByTestId(BOTTOM_ACTION_BAR_TEST_ID)).toHaveStyle({ paddingBottom: 46 });

    // Above a visible tab bar, which already takes the inset: only the bar's own padding.
    await rerender(
      <BottomTabBarHeightContext.Provider value={94}>{bar}</BottomTabBarHeightContext.Provider>,
    );
    expect(screen.getByTestId(BOTTOM_ACTION_BAR_TEST_ID)).toHaveStyle({ paddingBottom: 12 });
  });

  it("bottom action bar latches a primary action that asks to, until its loading clears", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    const bar = (loading: boolean) => (
      <BottomActionBar primary={{ label: "Xác nhận", onPress, loading, latch: true }} />
    );
    const { rerender } = await render(bar(false));
    const primary = () => screen.getByRole("button", { name: "Xác nhận" });

    await user.press(primary());
    await user.press(primary());
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(bar(true));
    await rerender(bar(false));
    await user.press(primary());
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("bottom action bar leaves a primary action without latch alone", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await render(<BottomActionBar primary={{ label: "Tạo phiếu", onPress }} />);

    await user.press(screen.getByRole("button", { name: "Tạo phiếu" }));
    await user.press(screen.getByRole("button", { name: "Tạo phiếu" }));

    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("bottom action bar keeps the caller's class on a secondary action", async () => {
    await render(
      <BottomActionBar
        secondary={[{ label: "Huỷ chuyến", onPress: jest.fn(), className: "min-w-[120px]" }]}
      />,
    );

    const className = String(screen.getByRole("button", { name: "Huỷ chuyến" }).props.className);
    expect(className).toContain("flex-1");
    expect(className).toContain("min-w-[120px]");
  });

  it("screen header shows the title and a back button only when it can go back", async () => {
    const onBack = jest.fn();
    const user = userEvent.setup();
    const { rerender } = await render(<ScreenHeader title="RCV-0001" titleMono onBack={onBack} />);

    expect(screen.getByRole("header", { name: "RCV-0001" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: UI_LABELS.shell.navBack }));
    expect(onBack).toHaveBeenCalledTimes(1);

    await rerender(<ScreenHeader title={MOBILE_LABELS.tabs.inbound} />);
    expect(screen.queryByRole("button", { name: UI_LABELS.shell.navBack })).toBeNull();
  });

  it("screen header shows the offline banner under its bar, once, only while offline", async () => {
    const online = useNetInfo();
    const netInfo = jest.mocked(useNetInfo);
    try {
      netInfo.mockReturnValue({
        type: NetInfoStateType.none,
        isConnected: false,
        isInternetReachable: false,
        details: null,
      });
      const { rerender } = await render(<ScreenHeader title={MOBILE_LABELS.tabs.inbound} />);
      expect(screen.getAllByRole("alert")).toHaveLength(1);
      expect(screen.getByRole("alert")).toHaveTextContent(MOBILE_LABELS.offline);
      expect(screen.getByRole("header", { name: MOBILE_LABELS.tabs.inbound })).toBeOnTheScreen();

      netInfo.mockReturnValue(online);
      await rerender(<ScreenHeader title={MOBILE_LABELS.tabs.inbound} />);
      expect(screen.queryByRole("alert")).toBeNull();
    } finally {
      netInfo.mockReturnValue(online);
    }
  });

  it("route error boundary renders retry", async () => {
    const retry = jest.fn(async () => undefined);
    const user = userEvent.setup();
    await render(
      <QueryClientProvider client={new QueryClient()}>
        <RouteErrorBoundary error={new ApiError(0, "NETWORK_ERROR", "x")} retry={retry} />
      </QueryClientProvider>,
    );
    // A failed load keeps the load error copy and has no extra way out.
    expect(screen.queryByRole("button", { name: MOBILE_LABELS.renderError.home })).toBeNull();

    expect(screen.getByText(UI_LABELS.loadError.networkTitle)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.retry }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("render error shows its own copy and a way back to the first hub", async () => {
    const retry = jest.fn(async () => undefined);
    const replace = jest.spyOn(router, "replace").mockImplementation(() => undefined);
    const user = userEvent.setup();
    try {
      await render(
        <QueryClientProvider client={new QueryClient()}>
          <RouteErrorBoundary error={new TypeError("x is undefined")} retry={retry} />
        </QueryClientProvider>,
      );

      // A crash while rendering is not a failed load: no "Không tải được dữ liệu".
      expect(screen.getByText(MOBILE_LABELS.renderError.title)).toBeOnTheScreen();
      expect(screen.getByText(MOBILE_LABELS.renderError.description)).toBeOnTheScreen();
      await user.press(screen.getByRole("button", { name: MOBILE_LABELS.retry }));
      expect(retry).toHaveBeenCalledTimes(1);
      await user.press(screen.getByRole("button", { name: MOBILE_LABELS.renderError.home }));
      // Permissions not known here, so every tab is kept and the first hub is Nhập hàng — the same
      // place the start route would pick (`useNavVisibility().firstVisibleHref`).
      expect(replace).toHaveBeenCalledWith(MOBILE_ROUTES.hubs.home);
      // …and the boundary is cleared, or a hub in the same tab would still show the error.
      expect(retry).toHaveBeenCalledTimes(2);
    } finally {
      replace.mockRestore();
    }
  });

  it("tab label shrinks to fit instead of cutting a long name", async () => {
    // At the 1.3 font-scale cap "Thực hiện đơn" did not fit a quarter of a 1080 px phone.
    function TabLabelProbe() {
      const { tabBarLabel } = useTabScreenOptions();
      return tabBarLabel({
        focused: false,
        color: COLOR_TOKENS.light["ink-tertiary"],
        children: "Thực hiện đơn",
      });
    }
    await render(<TabLabelProbe />);

    const label = screen.getByText("Thực hiện đơn");
    expect(label).toHaveProp("numberOfLines", 1);
    expect(label).toHaveProp("adjustsFontSizeToFit", true);
    expect(label.props.minimumFontScale).toBeGreaterThanOrEqual(0.75);
  });

  it("an open tab wears the brand colour, with a pill over its icon", async () => {
    function TabProbe() {
      const { tabBarActiveTintColor, tabBarLabel } = useTabScreenOptions();
      return tabBarLabel({
        focused: true,
        color: tabBarActiveTintColor,
        children: "Thực hiện đơn",
      });
    }
    await render(<TabProbe />);

    expect(screen.getByText("Thực hiện đơn")).toHaveStyle({ color: COLOR_TOKENS.light.brand });
  });
});
