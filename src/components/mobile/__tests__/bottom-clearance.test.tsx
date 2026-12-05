/**
 * MOB-SAFE-0303: nothing the worker must reach sits under the system navigation bar (Android 15 draws it over
 * the app). Under the real `app/` tree, the same way `navigation.test.tsx` mounts it — the backend is the only
 * stand-in — plus the shared pieces (`useBottomClearance`, `StationScroll`) on their own.
 */
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { BottomTabBarHeightCallbackContext, BottomTabBarHeightContext } from "expo-router/js-tabs";
import { getMockContext, renderRouter } from "expo-router/testing-library";
import { DeviceEventEmitter, Platform, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { MOBILE_ROUTES, MOBILE_STORAGE_KEYS } from "@/constants/mobile";
import { PERMISSION_QUERY } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { fetchMe } from "@/lib/auth/auth-api";
import { persistSession } from "@/lib/auth/token-store";
import { kv } from "@/lib/platform/storage";

import { apiReceipt, apiReceiptPage } from "@/features/receipt/__fixtures__/receipt";

import { FAB_CLEARANCE, LIST_FAB_TEST_ID, ListFab } from "@/components/shared/ListFab";
import { LIST_SCREEN_TEST_ID } from "@/components/shared/ListParts";
import { ListScreen } from "@/components/shared/ListScreen";
import { Text } from "@/components/ui";

import { BOTTOM_ACTION_BAR_TEST_ID } from "../BottomActionBar";
import { FLOATING_TAB_BAR_TEST_ID, FloatingTabBar } from "../FloatingTabBar";
import { KeyboardScreen } from "../KeyboardScreen";
import { STATION_SCROLL_BOTTOM_PADDING, StationScroll } from "../StationScroll";
import { useBottomClearance } from "../use-bottom-clearance";

import type { AuthUser } from "@/lib/auth/auth-store";
import type { ComponentProps, ReactNode } from "react";

jest.mock("@/lib/config", () => ({
  APP_CONFIG: { ok: true, apiUrl: "https://api.test/api/v1" },
}));
jest.mock("@/lib/auth/auth-api", () => ({
  loginRequest: jest.fn(),
  fetchMe: jest.fn(),
  logoutRequest: jest.fn(),
}));

// A phone with a 34 pt bottom inset (the home indicator, or Android's gesture / 3-button bar): the real
// provider of the app tree, started with these metrics instead of the zero ones Jest has.
const WINDOW_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};
const BOTTOM_INSET = WINDOW_METRICS.insets.bottom;
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual<typeof import("react-native-safe-area-context")>(
    "react-native-safe-area-context",
  );
  return {
    ...actual,
    SafeAreaProvider: (props: Parameters<typeof actual.SafeAreaProvider>[0]) =>
      actual.SafeAreaProvider({ ...props, initialMetrics: WINDOW_METRICS }),
  };
});

const me = jest.mocked(fetchMe);
const http = new MockAdapter(api);

const APP_DIR = "./app";
const HOUR_MS = 3_600_000;
const PRELOAD_TIMEOUT_MS = 120_000;
const BAR_PADDING = 12;
const TAB_BAR_HEIGHT = 94;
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
const PERMISSIONS = [
  "procurement-goods-receipts:VIEW_PAGE",
  "procurement-goods-receipts:CREATE",
  "procurement-goods-receipts:READ",
  "production-orders:READ",
];

async function openSignedIn(initialUrl: string) {
  await persistSession({ accessToken: "tok-stored", expiresAt: Date.now() + 8 * HOUR_MS });
  kv.set(MOBILE_STORAGE_KEYS.sessionOwner, ALICE.userId);
  http.onGet(PERMISSION_QUERY.path).reply(200, {
    success: true,
    data: { roles: [], permissions: PERMISSIONS, dataScope: "WAREHOUSE" },
  });
  return renderRouter(APP_DIR, { initialUrl });
}

beforeAll(() => {
  const routes = getMockContext(APP_DIR);
  for (const key of routes.keys()) routes(key);
}, PRELOAD_TIMEOUT_MS);

beforeEach(() => {
  http.reset();
  me.mockReset().mockResolvedValue(ALICE);
});

function withContexts(tabBarHeight: number | undefined, inset: number | undefined) {
  return function Wrapper({ children }: { children: ReactNode }) {
    const insets = inset === undefined ? null : { top: 0, right: 0, bottom: inset, left: 0 };
    return (
      <SafeAreaInsetsContext.Provider value={insets}>
        <BottomTabBarHeightContext.Provider value={tabBarHeight}>
          {children}
        </BottomTabBarHeightContext.Provider>
      </SafeAreaInsetsContext.Provider>
    );
  };
}

describe("useBottomClearance", () => {
  it("is the bottom inset with no tab bar below: outside the tabs, or a bar reporting height 0", async () => {
    const outside = await renderHook(() => useBottomClearance(), {
      wrapper: withContexts(undefined, 34),
    });
    expect(outside.result.current).toBe(34);

    const hidden = await renderHook(() => useBottomClearance(), { wrapper: withContexts(0, 34) });
    expect(hidden.result.current).toBe(34);
  });

  it("is 0 above a visible tab bar, which takes the inset itself", async () => {
    const { result } = await renderHook(() => useBottomClearance(), {
      wrapper: withContexts(TAB_BAR_HEIGHT, 34),
    });
    expect(result.current).toBe(0);
  });

  it("is 0 where there is no safe area provider at all", async () => {
    const { result } = await renderHook(() => useBottomClearance(), {
      wrapper: withContexts(0, undefined),
    });
    expect(result.current).toBe(0);
  });
});

describe("StationScroll", () => {
  const contentStyle = () =>
    StyleSheet.flatten(screen.getByTestId("scroll").props.contentContainerStyle);
  const scroll = (tabBarHeight: number) => {
    const Wrapper = withContexts(tabBarHeight, 34);
    return (
      <Wrapper>
        <StationScroll testID="scroll" contentContainerStyle={{ gap: 12 }} />
      </Wrapper>
    );
  };

  it("ends its content above the system bar when no tab bar is below", async () => {
    await render(scroll(0));
    expect(contentStyle()).toMatchObject({ paddingBottom: STATION_SCROLL_BOTTOM_PADDING + 34 });
  });

  it("adds only its own space above a visible tab bar, and keeps the caller's content style", async () => {
    await render(scroll(TAB_BAR_HEIGHT));
    expect(contentStyle()).toMatchObject({ paddingBottom: STATION_SCROLL_BOTTOM_PADDING, gap: 12 });
  });
});

// The bug: `FloatingTabBar` draws nothing while a screen hides it, so no layout event reported height 0 and
// React Navigation kept the old one — every screen that hides the bar thought a bar was still under it.
describe("a screen that hides the tab bar (receipt create form)", () => {
  it("clears the system bar itself: the action bar takes the bottom inset", async () => {
    await openSignedIn(MOBILE_ROUTES.receipts.create);

    const bar = await screen.findByTestId(BOTTOM_ACTION_BAR_TEST_ID);
    expect(screen.queryByTestId(FLOATING_TAB_BAR_TEST_ID)).toBeNull();
    expect(bar).toHaveStyle({ paddingBottom: BAR_PADDING + BOTTOM_INSET });
  });
});

describe("FloatingTabBar height report", () => {
  const spy = jest.fn();
  // Only what the bar reads of React Navigation's props; the rest of their (large) types is not its business,
  // so `as unknown as` is the one way to hand it a partial: this is a test double, not app code.
  const barProps = (tabBarStyle: object) =>
    ({
      state: { index: 0, routes: [{ key: "k", name: "home" }] },
      descriptors: { k: { options: { title: "Home", tabBarStyle } } },
      emitter: { emit: jest.fn() },
      navigateToTab: jest.fn(),
      insets: { top: 0, right: 0, bottom: BOTTOM_INSET, left: 0 },
      icons: {},
    }) as unknown as ComponentProps<typeof FloatingTabBar>;
  const bar = (tabBarStyle: object) => (
    <BottomTabBarHeightCallbackContext.Provider value={spy}>
      <FloatingTabBar {...barProps(tabBarStyle)} />
    </BottomTabBarHeightCallbackContext.Provider>
  );

  beforeEach(() => spy.mockClear());

  it("tells React Navigation the height is 0 while a screen hides the bar, and draws nothing", async () => {
    await render(bar({ display: "none", height: 0 }));

    expect(spy).toHaveBeenLastCalledWith(0);
    expect(screen.queryByTestId(FLOATING_TAB_BAR_TEST_ID)).toBeNull();
  });

  it("reports the measured height again when the bar is shown, and never 0 while it shows", async () => {
    const { rerender } = await render(bar({ display: "none", height: 0 }));
    await rerender(bar({}));

    const tabs = screen.getByTestId(FLOATING_TAB_BAR_TEST_ID);
    await act(async () =>
      fireEvent(tabs, "layout", { nativeEvent: { layout: { height: TAB_BAR_HEIGHT } } }),
    );
    expect(spy).toHaveBeenLastCalledWith(TAB_BAR_HEIGHT);

    spy.mockClear();
    await rerender(bar({}));
    expect(spy).not.toHaveBeenCalledWith(0);
  });
});

// With edge-to-edge the Android window no longer shrinks for the keyboard, so the screen must (emulator, MOB-SAFE-0303).
describe("KeyboardScreen", () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Platform.OS = originalOS;
  });

  async function openKeyboard(os: "android" | "ios", event: string) {
    Platform.OS = os;
    await render(
      <KeyboardScreen testID="screen">
        <View />
      </KeyboardScreen>,
    );
    const screenView = screen.getByTestId("screen");
    await act(async () =>
      fireEvent(screenView, "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 900 } },
        persist: () => undefined, // KeyboardAvoidingView keeps the event
      }),
    );
    expect(StyleSheet.flatten(screenView.props.style)).toMatchObject({ flex: 1 });
    await act(async () => {
      // The keyboard's top edge is at 600 on a 900-high window.
      DeviceEventEmitter.emit(event, {
        endCoordinates: { screenX: 0, screenY: 600, width: 400, height: 300 },
      });
    });
    return screenView;
  }

  it("on Android ends at the keyboard's top edge, and fills the window again once it closes", async () => {
    const view = await openKeyboard("android", "keyboardDidShow");
    expect(StyleSheet.flatten(view.props.style)).toMatchObject({ height: 600, flex: 0 });

    await act(async () => {
      DeviceEventEmitter.emit("keyboardDidHide", { endCoordinates: { height: 0 } });
    });
    expect(StyleSheet.flatten(view.props.style)).toMatchObject({ flex: 1 });
    expect(StyleSheet.flatten(view.props.style)).not.toHaveProperty("height");
  });

  it("on iOS pads its bottom by the keyboard's height", async () => {
    const view = await openKeyboard("ios", "keyboardWillShow");
    expect(StyleSheet.flatten(view.props.style)).toMatchObject({ paddingBottom: 300 });
  });
});

// MOB-SAFE-0612: a list and a detail are pushed screens, so no tab bar is below them and Android's bar (48 pt here)
// would cover the "Lập phiếu nhập" FAB and the last rows.
describe("list FAB and list content above the system bar", () => {
  const NAV_BAR = 48;
  const FAB_MARGIN = 16;
  const fabBottom = () =>
    StyleSheet.flatten(screen.getByTestId(LIST_FAB_TEST_ID).props.style).bottom;
  const listContent = (tabBarHeight: number) => {
    const Wrapper = withContexts(tabBarHeight, NAV_BAR);
    return (
      <Wrapper>
        <ListScreen
          status="success"
          items={[{ id: "1" }]}
          renderItem={() => <Text>row</Text>}
          keyExtractor={(item) => item.id}
          hasActiveFilters={false}
          emptyNoData={{ title: "none" }}
          onClearFilters={jest.fn()}
          hasNextPage={false}
          isFetchingNextPage={false}
          onEndReached={jest.fn()}
          isRefetching={false}
          onRefresh={jest.fn()}
          fab={{ label: "Lập phiếu nhập", onPress: jest.fn() }}
        />
      </Wrapper>
    );
  };

  it("lifts the FAB by the bottom inset when no tab bar is below, and not above a tab bar", async () => {
    const Bare = withContexts(0, NAV_BAR);
    const { unmount } = await render(
      <Bare>
        <ListFab label="Lập phiếu nhập" onPress={jest.fn()} />
      </Bare>,
    );
    expect(fabBottom()).toBe(FAB_MARGIN + NAV_BAR);
    await unmount();

    const WithBar = withContexts(TAB_BAR_HEIGHT, NAV_BAR);
    await render(
      <WithBar>
        <ListFab label="Lập phiếu nhập" onPress={jest.fn()} />
      </WithBar>,
    );
    expect(fabBottom()).toBe(FAB_MARGIN);
  });

  it("ends the list's rows above the FAB and the system bar", async () => {
    await render(listContent(0));
    const content = StyleSheet.flatten(
      screen.getByTestId(LIST_SCREEN_TEST_ID).props.contentContainerStyle,
    );
    expect(content.paddingBottom).toBe(FAB_CLEARANCE + NAV_BAR);
  });

  it("clears the system bar on the real receipts list route", async () => {
    http.onGet(/goods-receipts/).reply(200, apiReceiptPage([apiReceipt()]));
    await openSignedIn(MOBILE_ROUTES.receipts.list);
    await screen.findByTestId(LIST_FAB_TEST_ID);
    expect(screen.queryByTestId(FLOATING_TAB_BAR_TEST_ID)).toBeNull();
    expect(fabBottom()).toBe(FAB_MARGIN + BOTTOM_INSET);
  });

  it("clears the system bar under the receipt detail's action bar", async () => {
    const receipt = apiReceipt();
    http.onGet(`/goods-receipts/${receipt.id}`).reply(200, receipt);
    await openSignedIn(MOBILE_ROUTES.receipts.detail(receipt.id));
    const bar = await screen.findByTestId(BOTTOM_ACTION_BAR_TEST_ID);
    expect(bar).toHaveStyle({ paddingBottom: BAR_PADDING + BOTTOM_INSET });
  });
});
