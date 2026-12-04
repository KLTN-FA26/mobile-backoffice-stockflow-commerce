import { screen, userEvent } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { INVENTORY_OVERVIEW_PERMISSIONS as P } from "@/constants";
import { INVENTORY_LABELS as L } from "@/constants/inventory";
import { INVENTORY_MOBILE_LABELS as IM } from "@/constants/mobile/inventory";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { InventoryOverviewScreen } from "../components/InventoryOverviewScreen";

const http = new MockAdapter(api);
const UUID = "6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const level = {
  sku: "CUP-1",
  warehouseCode: "HCM",
  onHand: 240,
  available: 120,
  reserved: 120,
  allocated: 0,
  atp: 120,
  onHandCartons: 2,
  availableCartons: 1,
  reservedCartons: 1,
  allocatedCartons: 0,
  atpCartons: 1,
};
const hold = {
  reservationId: UUID,
  orderId: UUID,
  orderNumber: "SO-77",
  stockItemId: UUID,
  sku: "CUP-1",
  locationCode: "HCM-A01",
  quantity: 120,
  cartons: 1,
  status: "ACTIVE",
  reservedAt: "2026-11-30T03:00:00Z",
};
const page = (items: object[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

async function open(permissions: readonly string[] = [P.stockRead, P.reservationRead]) {
  await renderRoutes(
    { "warehouse/inventory/index": InventoryOverviewScreen },
    permissions,
    "/warehouse/inventory",
  );
  await screen.findByRole("header", { name: L.overviewTitle });
  return userEvent.setup();
}
const lookup = (user: ReturnType<typeof userEvent.setup>, sku: string) =>
  user.type(screen.getByLabelText(IM.skuLookup), sku, { submitEditing: true });

beforeEach(() => http.reset());

describe("inventory overview", () => {
  it("asks for a SKU first and sends nothing", async () => {
    await open();
    expect(screen.getByText(IM.skuPrompt)).toBeOnTheScreen();
    expect(http.history.get).toHaveLength(0);
  });

  // Exact SKU, upper case, only on submit (web `InventorySkuLookup`)
  it("shows stock per warehouse and the holds of the SKU", async () => {
    http.onGet("/inventory/stock-levels").reply(200, [level]);
    http.onGet("/inventory/reservations").reply(200, page([hold]));
    const user = await open();
    await lookup(user, "cup-1");
    expect(await screen.findByText("HCM")).toBeOnTheScreen();
    expect(http.history.get.find((r) => r.url === "/inventory/stock-levels")?.params).toEqual({
      sku: "CUP-1",
    });
    expect(await screen.findByText("SO-77", { exact: false })).toBeOnTheScreen();
  });

  it("says the SKU has no stock", async () => {
    http.onGet("/inventory/stock-levels").reply(200, []);
    http.onGet("/inventory/reservations").reply(200, page([]));
    const user = await open();
    await lookup(user, "CUP-9");
    expect(await screen.findByText(L.noStockLevels)).toBeOnTheScreen();
    expect(await screen.findByText(L.noReservations)).toBeOnTheScreen();
  });

  // Each section only with its own read code: no request is sent and then hidden
  it("a holds-only reader sees holds and asks no stock", async () => {
    http.onGet("/inventory/reservations").reply(200, page([hold]));
    const user = await open([P.reservationRead]);
    await lookup(user, "CUP-1");
    expect(await screen.findByText("SO-77", { exact: false })).toBeOnTheScreen();
    expect(http.history.get.some((r) => r.url === "/inventory/stock-levels")).toBe(false);
  });

  // Review: a deep link with a SKU the lookup refuses asks again instead of claiming "no stock"
  it("treats an invalid SKU in the link as no SKU", async () => {
    await renderRoutes(
      { "warehouse/inventory/index": InventoryOverviewScreen },
      [P.stockRead, P.reservationRead],
      "/warehouse/inventory?sku=a%20b",
    );
    expect(await screen.findByText(IM.skuPrompt)).toBeOnTheScreen();
    expect(screen.queryByText(L.noStockLevels)).toBeNull();
  });

  it("says so without either read code", async () => {
    await open([P.stockViewPage]);
    expect(screen.getByText(L.denied)).toBeOnTheScreen();
  });
});
