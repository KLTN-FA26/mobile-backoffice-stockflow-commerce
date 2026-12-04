import { fireEvent, screen } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { UI_LABELS, WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants";
import { WAREHOUSE_ROUTE_MOBILE_LABELS as WR } from "@/constants/mobile/warehouse-map";

import { api } from "@/lib/api/client";

import { renderWithProviders } from "@/test/render";

import { LAYOUT } from "../__fixtures__/layout";
import { WarehouseRouteMap } from "../components/WarehouseRouteMap";

import type { RouteMapPath } from "../route-line";

const http = new MockAdapter(api);
const R = UI_LABELS.warehouseMap.route;
const M = UI_LABELS.warehouseMap.map;

// Docs 05 §4.5 step 14: the BE orders the stops (BR-17) and gives each leg a path; the map only draws them
const PATH: RouteMapPath = {
  start: { locationCode: "HCM-RCV01", x: 2, y: 2 },
  origin: null,
  stops: [
    { sequence: 1, locationCode: "HCM-A01-1-A", x: 10, y: 6, state: "done", path: null },
    { sequence: 2, locationCode: "HCM-A01-2-A", x: 10, y: 6, state: "next", path: null },
    { sequence: 3, locationCode: "HCM-A01-1-B", x: 14, y: 6, state: "todo", path: null },
  ],
};

async function open(permissions: readonly string[] = [WAREHOUSE_LOCATION_PERMISSIONS.read]) {
  await renderWithProviders(<WarehouseRouteMap warehouseId="wh-hcm" path={PATH} />, {
    permissions,
  });
}

beforeEach(() => {
  http.reset();
  http.onGet("/warehouses/wh-hcm/layout").reply(200, LAYOUT);
});

describe("WarehouseRouteMap — the putaway trip's route on the plan", () => {
  it("draws the start and every stop, numbered in the BE's order, with its state", async () => {
    await open();
    const plan = await screen.findByLabelText(M.canvasLabel("Kho Hồ Chí Minh"));
    await fireEvent(plan, "layout", { nativeEvent: { layout: { width: 320, height: 320 } } });

    expect(screen.getByLabelText(R.start("HCM-RCV01"))).toBeOnTheScreen();
    expect(screen.getByLabelText(R.stop(1, "HCM-A01-1-A", "done"))).toBeOnTheScreen();
    expect(screen.getByLabelText(R.stop(2, "HCM-A01-2-A", "next"))).toBeOnTheScreen();
    expect(screen.getByLabelText(R.stop(3, "HCM-A01-1-B", "todo"))).toBeOnTheScreen();
  });

  it("explains the colours, the done one only when a stop is done, and that the path is an estimate", async () => {
    await open();
    expect(await screen.findByText(R.legendStart)).toBeOnTheScreen();
    expect(screen.getByText(R.legendNext)).toBeOnTheScreen();
    expect(screen.getByText(R.legendDone)).toBeOnTheScreen();
    expect(screen.getByText(WR.note)).toBeOnTheScreen();
  });

  it("says so without warehouse-locations:READ and loads no layout", async () => {
    await open([]);
    expect(screen.getByText(R.noRead)).toBeOnTheScreen();
    expect(http.history.get).toHaveLength(0);
  });

  it("says so when the layout does not load — the stop list still works", async () => {
    http.reset();
    http.onGet("/warehouses/wh-hcm/layout").reply(500, { success: false, errorCode: "INTERNAL" });
    await open();
    expect(await screen.findByText(R.loadFailed)).toBeOnTheScreen();
  });
});
