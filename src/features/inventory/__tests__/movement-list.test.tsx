import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { INVENTORY_PERMISSIONS as P } from "@/constants";
import { INVENTORY_LABELS as L, STOCK_MOVEMENT_LABELS } from "@/constants/inventory";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { LIST_SCREEN_TEST_ID } from "@/components/shared/ListParts";
import { SKELETON_CARD_TEST_ID } from "@/components/shared/ListSkeleton";

import { renderRoutes } from "@/test/render-route";

import { MovementListScreen } from "../components/MovementListScreen";

const http = new MockAdapter(api);
const READER = [P.movementViewPage, P.movementRead];
const UUID = "6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const row = (over: Record<string, unknown> = {}) => ({
  movementId: UUID,
  type: "MOVE",
  sku: "SKU-1",
  lotNumber: "LOT-A",
  fromLocation: "HCM-A01",
  toLocation: "HCM-B01",
  lpn: "LPN-1",
  quantity: 12,
  referenceType: "MOVE",
  occurredAt: "2026-11-30T03:00:00Z",
  ...over,
});
const page = (items: object[], hasNext = false, number = 0) => ({
  items,
  page: number,
  size: 20,
  totalElements: items.length + (hasNext ? 1 : 0),
  totalPages: hasNext ? 2 : 1,
  hasNext,
  hasPrevious: number > 0,
});
const open = (url = "/warehouse/inventory/movements", permissions: readonly string[] = READER) =>
  renderRoutes({ "warehouse/inventory/movements": MovementListScreen }, permissions, url);

beforeEach(() => http.reset());

describe("stock movement ledger", () => {
  it("shows card skeletons while loading", async () => {
    http.onGet("/inventory/movements").reply(() => new Promise(() => undefined));
    await open();
    expect(screen.getAllByTestId(SKELETON_CARD_TEST_ID).length).toBeGreaterThan(0);
  });

  it("lists movements with type, item and from → to", async () => {
    http.onGet("/inventory/movements").reply(200, page([row()]));
    await open();
    expect(await screen.findByText(STOCK_MOVEMENT_LABELS.MOVE)).toBeOnTheScreen();
    expect(screen.getByText("HCM-A01 → HCM-B01", { exact: false })).toBeOnTheScreen();
  });

  it("says the ledger is empty", async () => {
    http.onGet("/inventory/movements").reply(200, page([]));
    await open();
    expect(await screen.findByText(L.noMovements)).toBeOnTheScreen();
  });

  // Filters live in the route params with the web's keys
  it("filters by SKU, location and type from the route, and says when nothing matches", async () => {
    http.onGet("/inventory/movements").reply(200, page([]));
    await open("/warehouse/inventory/movements?sku=SKU-9&location=HCM-A01&type=MOVE");
    expect(await screen.findByText(MOBILE_LABELS.noResultsTitle)).toBeOnTheScreen();
    expect(http.history.get[0]?.params).toEqual({
      page: 0,
      size: expect.any(Number),
      sku: "SKU-9",
      location: "HCM-A01",
      type: "MOVE",
    });
  });

  // Review: an unknown type in the link is dropped from the query, so it is no filter either
  it("ignores an unknown type in the link", async () => {
    http.onGet("/inventory/movements").reply(200, page([]));
    await open("/warehouse/inventory/movements?type=NOPE");
    expect(await screen.findByText(L.noMovements)).toBeOnTheScreen();
  });

  it("shows the load error with a retry", async () => {
    http.onGet("/inventory/movements").reply(500, { success: false, errorCode: "INTERNAL" });
    await open();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  it("loads the next page at the end", async () => {
    const id = (i: number) => `6f1c2b3a-4d5e-4f60-8a7b-${String(i).padStart(12, "0")}`;
    const many = Array.from({ length: 20 }, (_, i) => row({ movementId: id(i), sku: `SKU-${i}` }));
    http
      .onGet("/inventory/movements")
      .reply((config) =>
        config.params?.page === 1
          ? [200, page([row({ movementId: id(99), sku: "SKU-LAST" })], false, 1)]
          : [200, page(many, true)],
      );
    await open();
    await screen.findByText("SKU-0", { exact: false });
    await fireEvent.scroll(screen.getByTestId(LIST_SCREEN_TEST_ID), {
      nativeEvent: {
        contentOffset: { x: 0, y: 2100 },
        contentSize: { width: 400, height: 3000 },
        layoutMeasurement: { width: 400, height: 900 },
      },
    });
    expect(await screen.findByText("SKU-LAST", { exact: false })).toBeOnTheScreen();
  });

  it("says so without the ledger permission", async () => {
    await open("/warehouse/inventory/movements", [P.movementViewPage]);
    expect(await screen.findByText(L.denied)).toBeOnTheScreen();
    expect(http.history.get).toHaveLength(0);
  });

  it("opens the filters", async () => {
    http.onGet("/inventory/movements").reply(200, page([row()]));
    await open();
    const user = userEvent.setup();
    await user.press(await screen.findByRole("button", { name: new RegExp(MOBILE_LABELS.filter) }));
    expect(await screen.findByText(L.movementType)).toBeOnTheScreen();
  });
});
