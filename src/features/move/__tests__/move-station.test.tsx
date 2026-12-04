import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  INVENTORY_PERMISSIONS,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";
import { MOVE_MOBILE_MESSAGES } from "@/constants/mobile/move";
import {
  MOVE_LABELS as L,
  MOVE_MESSAGES as M,
  MOVE_SUGGESTION_LIST_LABELS as S,
} from "@/constants/move";
import { STOCK_PACKAGE_PERMISSIONS } from "@/constants/permissions";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { renderRoutes } from "@/test/render-route";

import { MoveScreen } from "../components/MoveScreen";

const http = new MockAdapter(api);
const MOVER = [
  INVENTORY_PERMISSIONS.stockUpdate,
  STOCK_PACKAGE_PERMISSIONS.read,
  WAREHOUSE_PERMISSIONS.read,
  WAREHOUSE_LOCATION_PERMISSIONS.read,
];
const carton = (over: Record<string, unknown> = {}) => ({
  lpn: "LPN-1",
  sku: "SKU-1",
  lotNumber: null,
  onHand: 2,
  reserved: 0,
  status: "IN_STOCK",
  locationCode: "HCM-A01",
  ...over,
});
const LAYOUT = {
  shelves: [],
  areas: [
    { locationCode: "HCM-B01", usable: true, type: "STORAGE" },
    { locationCode: "HCM-A01", usable: true, type: "STORAGE" },
  ],
};

async function open(permissions: readonly string[] = MOVER) {
  await renderRoutes({ "warehouse/moves": MoveScreen }, permissions, "/warehouse/moves");
  await screen.findByRole("header", { name: L.title });
  return userEvent.setup();
}
const scanLpn = (user: ReturnType<typeof userEvent.setup>, code: string) =>
  user.type(screen.getByLabelText(L.scan), code, { submitEditing: true });
const scanTo = (user: ReturnType<typeof userEvent.setup>, code: string) =>
  user.type(screen.getByLabelText(L.toLocation), code, { submitEditing: true });
const moves = () => http.history.post.filter((r) => r.url === "/inventory/movements");

beforeEach(() => {
  http.reset();
  http.onGet("/warehouses").reply(200, { items: [{ id: "wh-1", prefix: "HCM", name: "Kho HCM" }] });
  http.onGet("/warehouses/wh-1/layout").reply(200, LAYOUT);
  http.onGet("/inventory/stock-packages/bin-suggestions").reply(200, {
    suggestions: [
      { locationCode: "HCM-C01", reason: "EMPTY", freeVolumeM3: null, freeWeightKg: null },
    ],
  });
  http.onGet("/inventory/stock-packages/LPN-1").reply(200, carton());
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse("u-1", "wh-1");
});

describe("move station", () => {
  it("says so without the move permission", async () => {
    await open([WAREHOUSE_PERMISSIONS.read]);
    expect(screen.getByText(L.denied)).toBeOnTheScreen();
    expect(screen.queryByLabelText(L.scan)).toBeNull();
  });

  // Review: never a blank station — no warehouse access or a failed load
  it("says the warehouse list is not readable", async () => {
    await open([INVENTORY_PERMISSIONS.stockUpdate]);
    expect(screen.getByText(MOBILE_LABELS.move.noWarehouseAccess)).toBeOnTheScreen();
  });

  it("offers a retry when the warehouses fail to load", async () => {
    http.onGet("/warehouses").reply(500, { success: false, errorCode: "INTERNAL", message: "x" });
    await open();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  it("works in the working warehouse, with no warehouse picker on the screen", async () => {
    await open();
    expect(await screen.findByLabelText(L.scan)).toBeOnTheScreen();
    expect(screen.queryByText(MOBILE_LABELS.putaway.warehouse)).toBeNull();
  });

  it("says why the send is locked before a destination is set", async () => {
    const user = await open();
    await scanLpn(user, "LPN-1");
    await screen.findByText(M.scanned("LPN-1"));
    expect(screen.getByRole("button", { name: L.submit })).toBeDisabled();
    expect(screen.getByText(MOBILE_LABELS.move.destinationRequired)).toBeOnTheScreen();
  });

  // docs 11 §4.1: scan the cartons, pick the destination, one request for the whole list
  it("moves the scanned cartons to the scanned destination, then clears the list", async () => {
    http
      .onPost("/inventory/movements")
      .reply(200, [{ lpn: "LPN-1", sku: "SKU-1", locationCode: "HCM-B01", status: "IN_STOCK" }]);
    const user = await open();
    await scanLpn(user, "lpn-1");
    expect(await screen.findByText(M.scanned("LPN-1"))).toBeOnTheScreen();
    await scanTo(user, "hcm-b01");
    await user.press(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(moves()).toHaveLength(1));
    const body = JSON.parse(String(moves()[0]?.data));
    expect(body).toEqual({ requestId: expect.any(String), lpns: ["LPN-1"], toLocation: "HCM-B01" });
    expect(await screen.findByText(L.resultSummary(1, "HCM-B01"))).toBeOnTheScreen();
    expect(screen.getByText(L.cartonsEmpty)).toBeOnTheScreen();
  });

  it.each([
    ["BR-05 held for an order", carton({ reserved: 1 }), M.held("LPN-1")],
    ["BR-04 not in stock", carton({ status: "QUARANTINED" }), M.notInStock("LPN-1", "QUARANTINED")],
    [
      "BR-01 another warehouse",
      carton({ locationCode: "HN-A01" }),
      M.cartonOtherWarehouse("LPN-1", "HCM"),
    ],
  ])("refuses a carton (%s) without adding it", async (_rule, refused, message) => {
    http.onGet("/inventory/stock-packages/LPN-1").reply(200, refused);
    const user = await open();
    await scanLpn(user, "LPN-1");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByText(L.cartonsEmpty)).toBeOnTheScreen();
  });

  it("says a carton is already in the list", async () => {
    const user = await open();
    await scanLpn(user, "LPN-1");
    await screen.findByText(M.scanned("LPN-1"));
    await scanLpn(user, "LPN-1");
    expect(await screen.findByText(M.duplicate("LPN-1"))).toBeOnTheScreen();
  });

  it("locks the send while a carton already stands at the destination", async () => {
    const user = await open();
    await scanLpn(user, "LPN-1");
    await screen.findByText(M.scanned("LPN-1"));
    await scanTo(user, "HCM-A01");
    // Under the destination and, as the lock reason, under the button (N7)
    expect(await screen.findAllByText(MOVE_MOBILE_MESSAGES.alreadyThere("LPN-1"))).toHaveLength(2);
    expect(screen.getByRole("button", { name: L.submit })).toBeDisabled();
  });

  // Review Focus 2: a lost response is sent again with the same request id
  it("sends again with the same request id after a network failure", async () => {
    http.onPost("/inventory/movements").networkErrorOnce();
    http.onPost("/inventory/movements").reply(200, []);
    const user = await open();
    await scanLpn(user, "LPN-1");
    await screen.findByText(M.scanned("LPN-1"));
    await scanTo(user, "HCM-B01");
    await user.press(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(moves()).toHaveLength(1));
    // The failure shows once the first send has settled; then the retry
    await screen.findByRole("alert");
    await user.press(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(moves()).toHaveLength(2));
    const id = (i: number) => JSON.parse(String(moves()[i]?.data)).requestId;
    expect(id(1)).toBe(id(0));
  });

  it("fills the destination from a suggested bin", async () => {
    const user = await open();
    await scanLpn(user, "LPN-1");
    await screen.findByText(M.scanned("LPN-1"));
    await user.press(await screen.findByRole("button", { name: S.chooseBin("HCM-C01") }));
    expect(await screen.findByText(S.chosen)).toBeOnTheScreen();
  });

  it("adds an unchecked LPN without the carton lookup permission", async () => {
    const user = await open([INVENTORY_PERMISSIONS.stockUpdate, WAREHOUSE_PERMISSIONS.read]);
    await scanLpn(user, "LPN-7");
    expect(await screen.findByText(M.addedUnverified("LPN-7"))).toBeOnTheScreen();
  });

  it("sends once on a double tap", async () => {
    http.onPost("/inventory/movements").reply(() => new Promise(() => undefined));
    const user = await open();
    await scanLpn(user, "LPN-1");
    await screen.findByText(M.scanned("LPN-1"));
    await scanTo(user, "HCM-B01");
    const submit = screen.getByRole("button", { name: L.submit });
    await user.press(submit);
    await user.press(submit);
    await waitFor(() => expect(moves()).toHaveLength(1));
  });
});
