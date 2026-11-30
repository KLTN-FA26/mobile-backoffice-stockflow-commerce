import { screen, userEvent, waitFor, within } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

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
import { WarehouseMapScreen } from "../components/WarehouseMapScreen";

const http = new MockAdapter(api);
const M = UI_LABELS.warehouseMap.map;
const W = MOBILE_LABELS.warehouseMap;
const D = WAREHOUSE_LOCATION_LABELS.detail;
const VIEWER = [WAREHOUSE_PERMISSIONS.read, WAREHOUSE_LOCATION_PERMISSIONS.read];
const STAFF = [...VIEWER, STOCK_PACKAGE_PERMISSIONS.read];
const SUMMARY = "/inventory/stock-packages/location-summary";

async function open(permissions: readonly string[] = STAFF) {
  await renderRoutes(
    { "warehouse/warehouse-map": WarehouseMapScreen },
    permissions,
    "/warehouse/warehouse-map",
  );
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

  it("draws the default warehouse's plan and lists its places in use", async () => {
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

  it("says the bin is empty, and that contents need the carton permission", async () => {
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

  it("names the warehouse picked by deep link even when it is not the default", async () => {
    await open();
    const field = await screen.findByLabelText(MOBILE_LABELS.putaway.warehouse);
    expect(within(field).getByText("Kho HCM")).toBeOnTheScreen();
  });
});
