import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";

import {
  UI_LABELS,
  WAREHOUSE_LOCATION_LABELS,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";
import { STOCK_PACKAGE_PERMISSIONS } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { renderRoutes } from "@/test/render-route";

import { LAYOUT } from "../__fixtures__/layout";
import { PLAN_PINCH_TEST_ID } from "../components/PlanCanvas";
import { WarehouseMapScreen } from "../components/WarehouseMapScreen";

const http = new MockAdapter(api);
const M = UI_LABELS.warehouseMap.map;
const W = MOBILE_LABELS.warehouseMap;
const D = WAREHOUSE_LOCATION_LABELS.detail;
const P = UI_LABELS.warehouseMap.panel;
const VIEWER = [WAREHOUSE_PERMISSIONS.read, WAREHOUSE_LOCATION_PERMISSIONS.read];
const STAFF = [...VIEWER, STOCK_PACKAGE_PERMISSIONS.read];
const SUMMARY = "/inventory/stock-packages/location-summary";

async function open(permissions: readonly string[] = STAFF, url = "/warehouse/warehouse-map") {
  await renderRoutes({ "warehouse/warehouse-map": WarehouseMapScreen }, permissions, url);
  await screen.findByRole("header", { name: W.title });
  return userEvent.setup();
}

beforeEach(() => {
  http.reset();
  http
    .onGet("/warehouses")
    .reply(200, { items: [{ id: "wh-hcm", prefix: "HCM", name: "Kho HCM" }] });
  http.onGet("/warehouses/wh-hcm/layout").reply(200, LAYOUT);
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse("u-1", "wh-hcm");
});

describe("warehouse map screen", () => {
  it("says so without warehouse-locations:READ and loads nothing", async () => {
    await open([WAREHOUSE_PERMISSIONS.read]);
    expect(screen.getByText(M.noReadDescription)).toBeOnTheScreen();
    expect(http.history.get.some((r) => r.url?.endsWith("/layout"))).toBe(false);
  });

  it("asks for the warehouse list permission before a warehouse can be picked", async () => {
    await open([WAREHOUSE_LOCATION_PERMISSIONS.read]);
    expect(screen.getByText(MOBILE_LABELS.move.noWarehouseAccess)).toBeOnTheScreen();
  });

  it("draws the working warehouse's plan and lists its places in use", async () => {
    await open();
    expect(await screen.findByLabelText(M.canvasLabel("Kho Hồ Chí Minh"))).toBeOnTheScreen();
    expect(screen.getByText("A01")).toBeOnTheScreen();
    expect(screen.getByText("RCV01")).toBeOnTheScreen();
    // BR-07: a place no longer in use holds no space — hidden until asked for
    expect(screen.queryByText("Z99")).toBeNull();
  });

  it("shows places no longer in use on request", async () => {
    const user = await open();
    await user.press(await screen.findByRole("switch", { name: M.showInactive(1) }));
    expect(await screen.findByText("Z99")).toBeOnTheScreen();
  });

  it("filters the places by code or name", async () => {
    const user = await open();
    await screen.findByText("A01");
    await user.type(screen.getByPlaceholderText(W.searchPlaces), "nhan hang");
    await waitFor(() => expect(screen.queryByText("A01")).toBeNull());
    expect(screen.getByText("RCV01")).toBeOnTheScreen();
    await user.clear(screen.getByPlaceholderText(W.searchPlaces));
    await user.type(screen.getByPlaceholderText(W.searchPlaces), "zzz");
    expect(await screen.findByText(W.noPlaceMatch)).toBeOnTheScreen();
  });

  it("opens a shelf with its levels and shows what a bin holds", async () => {
    http.onGet(SUMMARY, { params: { location: "HCM-A01-1-A" } }).reply(200, [
      {
        sku: "SOFA-01",
        lotNumber: "L1",
        status: "IN_STOCK",
        wholeCartons: 2,
        wholeCartonUnits: 4,
        looseUnits: 1,
        totalUnits: 5,
      },
    ]);
    const user = await open();
    await user.press(await screen.findByText("A01"));
    expect(await screen.findByText("A01 · Kệ A01")).toBeOnTheScreen();
    expect(screen.getByText("Khu A - Sofa")).toBeOnTheScreen();
    expect(screen.getByText(UI_LABELS.warehouseMap.panel.level(2))).toBeOnTheScreen();
    await user.press(screen.getByLabelText(new RegExp(`^${W.viewBin("HCM-A01-1-A")}`)));
    expect(await screen.findByText("SOFA-01 · Lô L1")).toBeOnTheScreen();
    expect(
      screen.getByText(`${D.wholeCartons}: 2 · ${D.looseUnits}: 1 · ${D.totalUnits}: 5`),
    ).toBeOnTheScreen();
  });

  it("says an empty location holds nothing", async () => {
    http.onGet(SUMMARY).reply(200, []);
    const user = await open();
    await user.press(await screen.findByText("RCV01"));
    expect(await screen.findByText(D.noContents)).toBeOnTheScreen();
  });

  it("does not ask for contents without inventory-stock-packages:READ", async () => {
    const user = await open(VIEWER);
    await user.press(await screen.findByText("RCV01"));
    expect(await screen.findByText(D.contentsNoPermission)).toBeOnTheScreen();
    expect(http.history.get.some((r) => r.url === SUMMARY)).toBe(false);
  });

  it("offers a retry when the layout does not load", async () => {
    http.resetHandlers();
    http
      .onGet("/warehouses")
      .reply(200, { items: [{ id: "wh-hcm", prefix: "HCM", name: "Kho HCM" }] });
    http.onGet("/warehouses/wh-hcm/layout").replyOnce(500);
    http.onGet("/warehouses/wh-hcm/layout").reply(200, LAYOUT);
    const user = await open();
    const retry = await screen.findByRole("button", { name: UI_LABELS.common.retry });
    await user.press(retry);
    expect(await screen.findByText("A01")).toBeOnTheScreen();
  });

  it("zooms the plan in steps and back to fit", async () => {
    const user = await open();
    await screen.findByText("A01");
    expect(screen.getByRole("button", { name: M.zoomOut })).toBeDisabled();
    await user.press(screen.getByRole("button", { name: M.zoomIn }));
    expect(screen.getByRole("button", { name: M.zoomOut })).toBeEnabled();
    await user.press(screen.getByRole("button", { name: M.zoomReset }));
    expect(screen.getByRole("button", { name: M.zoomReset })).toBeDisabled();
  });

  it("zooms the plan with two fingers, between fit and the buttons' max", async () => {
    await open();
    await screen.findByText("A01");
    const pinch = getByGestureTestId(PLAN_PINCH_TEST_ID);
    await act(() => fireGestureHandler(pinch, [{ scale: 1 }, { scale: 2 }, { scale: 2 }]));
    expect(screen.getByRole("button", { name: M.zoomOut })).toBeEnabled();
    await act(() => fireGestureHandler(pinch, [{ scale: 1 }, { scale: 100 }, { scale: 100 }]));
    expect(screen.getByRole("button", { name: M.zoomIn })).toBeDisabled();
    await act(() => fireGestureHandler(pinch, [{ scale: 1 }, { scale: 0.01 }, { scale: 0.01 }]));
    expect(screen.getByRole("button", { name: M.zoomOut })).toBeDisabled();
  });

  it("opens the plan full screen and closes it again", async () => {
    const user = await open();
    await screen.findByText("A01");
    expect(screen.queryByRole("button", { name: W.exitFullscreen })).toBeNull();
    await user.press(screen.getByRole("button", { name: W.fullscreen }));
    expect(screen.getByRole("button", { name: W.exitFullscreen })).toBeOnTheScreen();
    expect(screen.getAllByLabelText(M.canvasLabel("Kho Hồ Chí Minh"))).toHaveLength(2);
    await user.press(screen.getByRole("button", { name: W.exitFullscreen }));
    expect(screen.queryByRole("button", { name: W.exitFullscreen })).toBeNull();
  });

  it("closes the full-screen plan when a shelf is tapped there, and opens that shelf", async () => {
    http.onGet(SUMMARY).reply(200, []);
    const user = await open();
    await screen.findByText("A01");
    await user.press(screen.getByRole("button", { name: W.fullscreen }));
    const [, full] = screen.getAllByLabelText(M.canvasLabel("Kho Hồ Chí Minh"));
    await fireEvent(full, "layout", { nativeEvent: { layout: { width: 375, height: 700 } } });
    const shelves = screen.getAllByLabelText(new RegExp(`^${P.shelf} A01 `));
    await fireEvent.press(shelves[shelves.length - 1]);
    expect(screen.queryByRole("button", { name: W.exitFullscreen })).toBeNull();
    expect(await screen.findByText("A01 · Kệ A01")).toBeOnTheScreen();
  });

  it("draws the working warehouse's map, ignoring a warehouse in the link, with no picker", async () => {
    http.onGet("/warehouses").reply(200, {
      items: [
        { id: "wh-hcm", prefix: "HCM", name: "Kho HCM" },
        { id: "wh-bd", prefix: "BD", name: "Kho Bình Dương" },
      ],
    });
    await open(STAFF, "/warehouse/warehouse-map?warehouseId=wh-bd");
    expect(await screen.findByLabelText(M.canvasLabel("Kho Hồ Chí Minh"))).toBeOnTheScreen();
    expect(screen.queryByLabelText(MOBILE_LABELS.putaway.warehouse)).toBeNull();
    expect(http.history.get.some((r) => r.url === "/warehouses/wh-bd/layout")).toBe(false);
  });

  it("loads no map without a working warehouse", async () => {
    useAppStore.setState(useAppStore.getInitialState(), true);
    await open();
    await waitFor(() => expect(http.history.get.some((r) => r.url === "/warehouses")).toBe(true));
    expect(http.history.get.some((r) => r.url?.endsWith("/layout"))).toBe(false);
  });

  it("warns when the layout says the warehouse was deactivated meanwhile", async () => {
    http.onGet("/warehouses/wh-hcm/layout").reply(200, {
      ...LAYOUT,
      warehouse: { ...LAYOUT.warehouse, status: "INACTIVE" },
    });
    await open();
    expect(await screen.findByText(M.inactiveWarehouse)).toBeOnTheScreen();
    expect(screen.getByText("A01")).toBeOnTheScreen();
  });

  it("says when every place is out of use", async () => {
    http.resetHandlers();
    http
      .onGet("/warehouses")
      .reply(200, { items: [{ id: "wh-hcm", prefix: "HCM", name: "Kho HCM" }] });
    http.onGet("/warehouses/wh-hcm/layout").reply(200, {
      ...LAYOUT,
      shelves: LAYOUT.shelves.filter((shelf) => shelf.status === "INACTIVE"),
      areas: [],
    });
    await open();
    expect(await screen.findByText(W.allInactive)).toBeOnTheScreen();
  });

  it("draws the plan once measured, without places out of use; tapping a shelf opens it", async () => {
    await open();
    const plan = await screen.findByLabelText(M.canvasLabel("Kho Hồ Chí Minh"));
    await fireEvent(plan, "layout", { nativeEvent: { layout: { width: 320, height: 320 } } });
    expect(await screen.findByLabelText(new RegExp(`^${P.shelf} A01 — `))).toBeOnTheScreen();
    expect(screen.getByLabelText(new RegExp(`^${P.area} RCV01 `))).toBeOnTheScreen();
    // BR-07: Z99 is out of use, so the plan does not draw it until asked
    expect(screen.queryByLabelText(new RegExp(`^${P.shelf} Z99`))).toBeNull();
    // SVG shapes answer through react-native-svg's responder, not a Pressable, so press the shape directly
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${P.shelf} A01 — `)));
    expect(await screen.findByText("A01 · Kệ A01")).toBeOnTheScreen();
  });

  it("draws places out of use on the plan once asked for", async () => {
    const user = await open();
    await user.press(await screen.findByRole("switch", { name: M.showInactive(1) }));
    const plan = screen.getByLabelText(M.canvasLabel("Kho Hồ Chí Minh"));
    await fireEvent(plan, "layout", { nativeEvent: { layout: { width: 320, height: 320 } } });
    expect(await screen.findByLabelText(new RegExp(`^${P.shelf} Z99`))).toBeOnTheScreen();
  });

  describe("opened for one location (putaway stop, pick line — 'Xem trên bản đồ')", () => {
    const measure = async () => {
      const plan = await screen.findByLabelText(M.canvasLabel("Kho Hồ Chí Minh"));
      await fireEvent(plan, "layout", { nativeEvent: { layout: { width: 320, height: 320 } } });
    };

    it("says where the location is and lights its shelf up on the plan", async () => {
      await open(STAFF, "/warehouse/warehouse-map?warehouseId=wh-hcm&focus=hcm-a01-2-a");
      expect(await screen.findByText("HCM-A01-2-A")).toBeOnTheScreen();
      expect(screen.getByText(W.focusShelf("A01", 2))).toBeOnTheScreen();
      await measure();
      expect(
        screen.getByLabelText(new RegExp(`^${P.shelf} A01 — .* · ${W.selected}$`)),
      ).toBeOnTheScreen();
      expect(
        screen.queryByLabelText(new RegExp(`^${P.area} RCV01 .* · ${W.selected}$`)),
      ).toBeNull();
    });

    it("opens that shelf with the location's bin already open", async () => {
      http.onGet(SUMMARY, { params: { location: "HCM-A01-2-A" } }).reply(200, []);
      const user = await open(STAFF, "/warehouse/warehouse-map?focus=HCM-A01-2-A");
      await user.press(await screen.findByRole("button", { name: W.openPlace }));
      expect(await screen.findByText("A01 · Kệ A01")).toBeOnTheScreen();
      expect(await screen.findByText(W.binContents("HCM-A01-2-A"))).toBeOnTheScreen();
    });

    it("lights up a storage area by its location code", async () => {
      await open(STAFF, "/warehouse/warehouse-map?focus=HCM-RCV01");
      expect(await screen.findByText(W.focusArea("RCV01"))).toBeOnTheScreen();
      await measure();
      expect(
        screen.getByLabelText(new RegExp(`^${P.area} RCV01 .* · ${W.selected}$`)),
      ).toBeOnTheScreen();
    });

    it("says a code this warehouse's map does not have, and lights nothing up", async () => {
      await open(STAFF, "/warehouse/warehouse-map?focus=HNI-B02-1-A");
      expect(await screen.findByText(W.focusMissing("HNI-B02-1-A"))).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: W.openPlace })).toBeNull();
      await measure();
      expect(screen.getByLabelText(new RegExp(`^${P.shelf} A01 — `))).toBeOnTheScreen();
      expect(screen.queryByLabelText(new RegExp(` · ${W.selected}$`))).toBeNull();
    });
  });
});
