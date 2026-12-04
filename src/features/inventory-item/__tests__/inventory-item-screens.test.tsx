import { screen } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { INVENTORY_ITEM_PERMISSIONS as P } from "@/constants";
import { INVENTORY_ITEM_UI_LABELS as L } from "@/constants/labels-inventory-item";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { SKELETON_CARD_TEST_ID } from "@/components/shared/ListSkeleton";

import { renderRoutes } from "@/test/render-route";

import { InventoryItemDetailScreen } from "../components/InventoryItemDetailScreen";
import { InventoryItemListScreen } from "../components/InventoryItemListScreen";

const http = new MockAdapter(api);
const READER = [P.viewPage, P.read];
const item = (over: Record<string, unknown> = {}) => ({
  id: "it-1",
  sku: "CUP-1",
  version: 3,
  logistics: { unitOfMeasure: "PCS", barcode: "893000" },
  ...over,
});
const page = (items: object[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const summary = { id: "it-1", sku: "CUP-1", unitOfMeasure: "PCS", barcode: "893000" };

function Detail() {
  return <InventoryItemDetailScreen id="it-1" />;
}

beforeEach(() => http.reset());

describe("inventory item list", () => {
  const open = (url = "/warehouse/inventory-items", permissions: readonly string[] = READER) =>
    renderRoutes({ "warehouse/inventory-items/index": InventoryItemListScreen }, permissions, url);

  it("shows card skeletons while loading", async () => {
    http.onGet("/inventory/items").reply(() => new Promise(() => undefined));
    await open();
    expect(screen.getAllByTestId(SKELETON_CARD_TEST_ID).length).toBeGreaterThan(0);
  });

  it("lists items with unit and barcode", async () => {
    http.onGet("/inventory/items").reply(200, page([summary]));
    await open();
    expect(await screen.findByText("CUP-1")).toBeOnTheScreen();
    expect(screen.getByText("893000", { exact: false })).toBeOnTheScreen();
  });

  it("says there are none, or that the search finds none", async () => {
    http.onGet("/inventory/items").reply(200, page([]));
    await open();
    expect(await screen.findByText(L.empty.noItems)).toBeOnTheScreen();
  });

  it("searches by q from the route", async () => {
    http.onGet("/inventory/items").reply(200, page([]));
    await open("/warehouse/inventory-items?q=CUP");
    expect(await screen.findByText(MOBILE_LABELS.noResultsTitle)).toBeOnTheScreen();
    expect(http.history.get[0]?.params).toMatchObject({ q: "CUP" });
  });

  it("shows the load error with a retry", async () => {
    http.onGet("/inventory/items").reply(500, { success: false, errorCode: "INTERNAL" });
    await open();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });
});

describe("inventory item detail", () => {
  const open = async (permissions: readonly string[]) => {
    http.onGet("/inventory/items/it-1").reply(200, item());
    await renderRoutes(
      { "warehouse/inventory-items/it-1": Detail },
      permissions,
      "/warehouse/inventory-items/it-1",
    );
  };

  it("shows logistics, read-only (web 2026-12: edited on the product variant)", async () => {
    await open(READER);
    expect(await screen.findByText("PCS")).toBeOnTheScreen();
    // BE issue 490 (Q9): the rotate flag is edited on the base variant, not here
    expect(screen.queryByText(L.yes)).toBeNull();
    expect(screen.queryByRole("button", { name: L.editLogistics })).toBeNull();
  });

  it("says the item cannot be read without READ", async () => {
    await open([P.viewPage]);
    expect(http.history.get).toHaveLength(0);
  });
});
