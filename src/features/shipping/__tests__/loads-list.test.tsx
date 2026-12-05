import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  SHIPMENT_PERMISSIONS,
  SHIPPING_ERROR_MESSAGES,
  UI_LABELS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { SKELETON_CARD_TEST_ID } from "@/components/shared/ListSkeleton";

import { renderRoutes } from "@/test/render-route";

import { ftlRow } from "../__fixtures__/ftl-load";
import { LoadListScreen } from "../components/LoadListScreen";

const L = UI_LABELS.shipping.loads;
const http = new MockAdapter(api);
const ME = "u-1";
const STAFF = [
  SHIPMENT_PERMISSIONS.viewPage,
  SHIPMENT_PERMISSIONS.read,
  WAREHOUSE_PERMISSIONS.read,
];
const page = (items: object[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const loadCalls = () => http.history.get.filter((r) => r.url === "/fulfillment/loads");

async function open(url = "/fulfillment/loads", permissions: readonly string[] = STAFF) {
  const view = await renderRoutes(
    { "fulfillment/loads/index": LoadListScreen, "fulfillment/loads/[id]/index": () => null },
    permissions,
    url,
    ME,
  );
  return { ...view, user: userEvent.setup() };
}

beforeEach(() => {
  http.reset();
  http
    .onGet("/warehouses")
    .reply(200, { items: [{ id: "wh-hcm", prefix: "HCM", name: "Kho HCM" }] });
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse(ME, "wh-hcm");
});

describe("loads list", () => {
  it("shows card skeletons while loading", async () => {
    http.onGet("/fulfillment/loads").reply(() => new Promise(() => undefined));
    await open();
    expect((await screen.findAllByTestId(SKELETON_CARD_TEST_ID)).length).toBeGreaterThan(0);
  });

  // N9: the working warehouse scopes the list (never sent as X-Warehouse-Id)
  it("lists the working warehouse's loads: code, plan, plate and driver, progress, status", async () => {
    http.onGet("/fulfillment/loads").reply(200, page([ftlRow({ code: "LD-F001" })]));
    await open();
    expect(await screen.findByText("LD-F001")).toBeOnTheScreen();
    expect(loadCalls()[0]?.params).toMatchObject({ warehouseId: "wh-hcm" });
    expect(
      screen.getByText(new RegExp(MOBILE_LABELS.loads.progress(ftlRow().packageCount))),
    ).toBeOnTheScreen();
  });

  it("searches by code, plate, waybill number or plan code", async () => {
    http.onGet("/fulfillment/loads").reply(200, page([]));
    const { user } = await open();
    await user.type(screen.getByRole("search"), "51C");
    await waitFor(() => expect(loadCalls().at(-1)?.params).toMatchObject({ search: "51C" }));
  });

  it("says there are no loads", async () => {
    http.onGet("/fulfillment/loads").reply(200, page([]));
    await open();
    expect(await screen.findByText(L.empty.noDataTitle)).toBeOnTheScreen();
  });

  it("says nothing matches a status filter", async () => {
    http.onGet("/fulfillment/loads").reply(200, page([]));
    await open("/fulfillment/loads?status=LOADING");
    expect(await screen.findByText(MOBILE_LABELS.noResultsTitle)).toBeOnTheScreen();
    expect(loadCalls().at(-1)?.params).toMatchObject({ status: "LOADING" });
  });

  // NC-2: a waybill number of the system's layout with a wrong check digit is a 400 the user can fix
  it("a waybill number with a wrong check digit is said under the search box, not as a failed list; clearing the search lists again", async () => {
    http
      .onGet("/fulfillment/loads", {
        params: expect.objectContaining({ search: "SFC-HAN-261204-007-1" }),
      })
      .reply(400, {
        success: false,
        errorCode: "WAYBILL_CHECK_DIGIT_INVALID",
        message: "The waybill number's check digit does not match",
      });
    http.onGet("/fulfillment/loads").reply(200, page([ftlRow({ code: "LD-F001" })]));
    const { user } = await open();
    expect(await screen.findByText("LD-F001")).toBeOnTheScreen();
    await user.type(screen.getByRole("search"), "SFC-HAN-261204-007-1");
    expect(
      await screen.findByText(SHIPPING_ERROR_MESSAGES.WAYBILL_CHECK_DIGIT_INVALID),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: MOBILE_LABELS.retry })).toBeNull();
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.clearFilters }));
    expect(await screen.findByText("LD-F001")).toBeOnTheScreen();
  });

  it("a card names the plate and driver, never a carrier", async () => {
    http
      .onGet("/fulfillment/loads")
      .reply(
        200,
        page([ftlRow({ code: "LD-F001", vehiclePlate: "51C-628.14", driverName: "Lê Văn Xế" })]),
      );
    await open();
    expect(await screen.findByText("51C-628.14 · Lê Văn Xế")).toBeOnTheScreen();
  });

  it("shows the load error with a retry", async () => {
    http.onGet("/fulfillment/loads").reply(500, { success: false, errorCode: "INTERNAL" });
    await open();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  // Backend phải re-check (DispatchController: fulfillment-shipments:READ)
  it("says so without the read code and loads nothing", async () => {
    await open("/fulfillment/loads", [SHIPMENT_PERMISSIONS.viewPage]);
    expect(await screen.findByText(MOBILE_LABELS.loads.noRead)).toBeOnTheScreen();
    expect(loadCalls()).toHaveLength(0);
  });

  it("opens a load", async () => {
    http
      .onGet("/fulfillment/loads")
      .reply(200, page([ftlRow({ loadId: "ld-1", code: "LD-F001" })]));
    const { user } = await open();
    await user.press(await screen.findByRole("button", { name: new RegExp("LD-F001") }));
    expect(screen).toHavePathname(MOBILE_ROUTES.loads.detail("ld-1"));
  });
});
