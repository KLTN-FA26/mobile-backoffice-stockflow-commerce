import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router } from "expo-router";

import {
  PUTAWAY_EXECUTE_LABELS as EX,
  PUTAWAY_TRIP_LABELS as L,
  PUTAWAY_TRIP_PERMISSIONS as TP,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS, PUTAWAY_BIN_SCAN_LABELS as B } from "@/constants/mobile";
import { PUTAWAY_TRIP_MOBILE_LABELS as PT } from "@/constants/mobile/putaway";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { renderRoutes } from "@/test/render-route";

import { PutawayTripScreen } from "../components/PutawayTripScreen";
import { TripRouteMapScreen } from "../components/TripRouteMapScreen";

import { trip, tripCarton } from "./trip-fixtures";

const http = new MockAdapter(api);
const CURRENT = "/putaway-trips/current";
const BASE = "/putaway-trips/trip-1";
const WORKER = [TP.viewPage, TP.read, TP.update];
const MANAGER = [TP.viewPage, TP.read, TP.update, TP.approve];
// `renderRoutes` signs in as u-1: the fixture trip belongs to u-test unless told otherwise
const mine = (over: Parameters<typeof trip>[0] = {}) => trip({ operatorId: "u-1", ...over });

function MyTrip() {
  return <PutawayTripScreen />;
}
function TripById() {
  return <PutawayTripScreen tripId="trip-1" />;
}

async function openMine(current: unknown, permissions: readonly string[] = WORKER) {
  http.onGet(CURRENT).reply(200, current);
  await renderRoutes({ "inbound/putaway/trip": MyTrip }, permissions, "/inbound/putaway/trip");
  await screen.findByRole("header", { name: L.title });
  return userEvent.setup();
}

const scan = (user: ReturnType<typeof userEvent.setup>, label: string, code: string) =>
  user.type(screen.getByLabelText(label), code, { submitEditing: true });

beforeEach(() => {
  http.reset();
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse("u-1", "wh-1");
});

describe("putaway trip — start", () => {
  // docs 05 §4.5: no open trip → open one at the warehouse (BR-15: one open trip per person)
  it("opens a trip at the working warehouse with an idempotency key", async () => {
    http.onPost("/putaway-trips").reply(200, mine());
    http
      .onGet("/warehouses")
      .reply(200, { items: [{ id: "wh-1", prefix: "HCM", name: "Kho HCM" }] });
    const user = await openMine(null, [...WORKER, WAREHOUSE_PERMISSIONS.read]);
    await user.press(await screen.findByRole("button", { name: L.start.submit }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ warehouseId: "wh-1" });
    expect(typeof http.history.post[0]?.headers?.["Idempotency-Key"]).toBe("string");
  });

  // Review: the warehouse picked on the list reaches the trip, not only the default one
  it("opens the trip at the warehouse passed from the list", async () => {
    http.onGet(CURRENT).reply(200, null);
    http.onPost("/putaway-trips").reply(200, mine({ warehouseId: "wh-2" }));
    await renderRoutes(
      { "inbound/putaway/trip": MyTrip },
      WORKER,
      "/inbound/putaway/trip?warehouseId=wh-2",
    );
    const user = userEvent.setup();
    await user.press(await screen.findByRole("button", { name: L.start.submit }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ warehouseId: "wh-2" });
  });

  it("a reader cannot open a trip", async () => {
    await openMine(null, [TP.viewPage, TP.read]);
    expect(await screen.findByText(L.start.noPermission)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: L.start.submit })).toBeNull();
  });
});

describe("putaway trip — loading", () => {
  it("loads a scanned carton onto the cart", async () => {
    http.onPost(`${BASE}/cartons`).reply(200, mine({ cartons: [tripCarton()] }));
    const user = await openMine(mine());
    await scan(user, L.load.field, "LPN-1");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ lpn: "LPN-1" });
  });

  // Owner, 2026-12-04: the camera stays open while the cart is loaded
  it("opens the camera in continuous mode", async () => {
    const user = await openMine(mine());
    const push = jest.spyOn(router, "push").mockImplementation(() => undefined);
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.openCamera }));
    const target = push.mock.calls[0]?.[0];
    expect(typeof target === "object" ? target.params?.mode : undefined).toBe("continuous");
    push.mockRestore();
  });

  it("keeps a carton that failed in transit to send again, or skips it", async () => {
    http.onPost(`${BASE}/cartons`).networkErrorOnce();
    http.onPost(`${BASE}/cartons`).reply(200, mine({ cartons: [tripCarton()] }));
    const user = await openMine(mine());
    await scan(user, L.load.field, "LPN-1");
    expect(await screen.findByText(MOBILE_LABELS.scan.pendingCode("LPN-1"))).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.resend }));
    await waitFor(() => expect(http.history.post).toHaveLength(2));
  });

  // docs 05 §5: Loading → In Progress needs at least one carton
  it("locks the start on an empty cart, with the reason", async () => {
    await openMine(mine());
    expect(screen.getByRole("button", { name: L.load.depart })).toBeDisabled();
    expect(screen.getByText(L.load.emptyCart)).toBeOnTheScreen();
  });

  it("starts the trip and unloads a carton", async () => {
    http.onPost(`${BASE}/departure`).reply(200, mine({ status: "IN_PROGRESS" }));
    http.onDelete(`${BASE}/cartons/LPN-1`).reply(200, mine());
    const user = await openMine(mine({ cartons: [tripCarton()] }));
    await user.press(screen.getByRole("button", { name: L.cart.unload("LPN-1") }));
    await waitFor(() => expect(http.history.delete).toHaveLength(1));
    await user.press(screen.getByRole("button", { name: L.load.depart }));
    await waitFor(() => expect(http.history.post.map((r) => r.url)).toContain(`${BASE}/departure`));
  });

  it("cancels the trip after asking", async () => {
    http.onPost(`${BASE}/closure`).reply(200, mine({ status: "CLOSED" }));
    const user = await openMine(mine());
    await user.press(screen.getByRole("button", { name: L.close.loadingAction }));
    expect(await screen.findByText(L.close.title)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: L.close.loadingAction }));
    await waitFor(() => expect(http.history.post.map((r) => r.url)).toEqual([`${BASE}/closure`]));
  });
});

describe("putaway trip — in progress", () => {
  const onRoute = mine({
    status: "IN_PROGRESS",
    cartons: [tripCarton({ assignedLocationCode: "A-01", stopSequence: 1, holding: true })],
    stops: [{ sequence: 1, locationCode: "A-01", lpns: ["LPN-1"] }],
  });

  // Scan by bin (owner, 2026-12-06): the trip takes only a bin, which opens that bin's screen
  it("scans the bin first, which opens its screen to scan cartons into", async () => {
    http.onGet(CURRENT).reply(200, onRoute);
    await renderRoutes(
      { "inbound/putaway/trip": MyTrip, "inbound/putaway/trip-bin": () => null },
      WORKER,
      "/inbound/putaway/trip",
    );
    const user = userEvent.setup();
    await screen.findByLabelText(B.binField.label);
    expect(screen.getByText(B.binField.hint)).toBeOnTheScreen();
    await scan(user, B.binField.label, "A-01");
    await waitFor(() => expect(screen).toHavePathname("/inbound/putaway/trip-bin"));
    expect(screen).toHaveSearchParams({ tripId: "trip-1", code: "A-01" });
    expect(http.history.post).toHaveLength(0);
  });

  // Owner, 2026-11-30: no field takes the focus by itself
  it("asks for the bin first when a carton is scanned on the trip, and sends nothing", async () => {
    const focus = jest.requireActual<{ default: { focus: jest.Mock } }>(
      "@react-native/jest-preset/jest/MockNativeMethods",
    ).default.focus;
    const user = await openMine(onRoute);
    focus.mockClear();
    await scan(user, B.binField.label, "LPN-1");
    expect(await screen.findByText(B.binFirst)).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
    expect(focus).not.toHaveBeenCalled();
  });

  // Mobile: each stop opens the warehouse map with its bin lit up — only for whoever may read the map
  it("shows a stop's bin on the warehouse map", async () => {
    http.onGet(CURRENT).reply(200, onRoute);
    await renderRoutes(
      { "inbound/putaway/trip": MyTrip, "place-map": () => null },
      [...WORKER, WAREHOUSE_LOCATION_PERMISSIONS.read],
      "/inbound/putaway/trip",
    );
    const user = userEvent.setup();
    await user.press(
      await screen.findByRole("button", { name: MOBILE_LABELS.warehouseMap.viewOnMapFor("A-01") }),
    );
    await waitFor(() => expect(screen).toHavePathname("/place-map"));
    expect(screen).toHaveSearchParams({ focus: "A-01", warehouseId: "wh-1" });
  });

  // Owner, 2026-11-30 (web: the map in TripRouteSection): the whole route on the warehouse map, one tap from the trip
  it("opens the whole route on the warehouse map from the top of the trip", async () => {
    http.onGet(CURRENT).reply(200, onRoute);
    await renderRoutes(
      { "inbound/putaway/trip": MyTrip, "trip-map": () => null },
      [...WORKER, WAREHOUSE_LOCATION_PERMISSIONS.read],
      "/inbound/putaway/trip",
    );
    const user = userEvent.setup();
    await user.press(await screen.findByRole("button", { name: MOBILE_LABELS.putaway.routeOnMap }));
    await waitFor(() => expect(screen).toHavePathname("/trip-map"));
    expect(screen).toHaveSearchParams({ tripId: "trip-1" });
  });

  it("shows the route map with the stop list, read only", async () => {
    http.onGet(BASE).reply(200, onRoute);
    const routeMap = jest.fn(() => null);
    function MapRoute() {
      return <TripRouteMapScreen tripId="trip-1" routeMap={routeMap} />;
    }
    await renderRoutes({ "trip-map": MapRoute }, WORKER, "/trip-map");
    expect(await screen.findByText("A-01")).toBeOnTheScreen();
    expect(routeMap).toHaveBeenCalledWith(expect.objectContaining({ id: "trip-1" }));
    // Reassigning a carton stays on the trip itself
    expect(screen.queryByRole("button", { name: PT.reassign("LPN-1") })).toBeNull();
  });

  it("offers no map without warehouse-locations:READ", async () => {
    await openMine(onRoute);
    expect(screen.getByText("A-01")).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: MOBILE_LABELS.warehouseMap.viewOnMapFor("A-01") }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: MOBILE_LABELS.putaway.routeOnMap })).toBeNull();
  });

  // Docs 05 §4.5 step 15, web `TripPutawayRow`: the bins BE offers the carton now, the one it holds ticked; one tap moves it
  it("chooses another bin for a carton from the suggested bins", async () => {
    http.onGet(`${BASE}/bin-options`).reply(200, [
      {
        putawayTaskId: "t-1",
        lpn: "LPN-1",
        assignedLocationCode: "A-01",
        cartonVolumeM3: 0.1,
        options: [
          {
            locationCode: "A-01",
            reason: "EMPTY",
            freeVolumeM3: 3,
            freeWeightKg: null,
            assigned: true,
          },
          {
            locationCode: "A-02",
            reason: "SAME_SKU",
            freeVolumeM3: 1.5,
            freeWeightKg: null,
            assigned: false,
          },
        ],
      },
    ]);
    http.onPut(`${BASE}/cartons/LPN-1/assignment`).reply(200, onRoute);
    const user = await openMine(onRoute);
    await user.press(screen.getByRole("button", { name: PT.reassign("LPN-1") }));
    expect(await screen.findByText(EX.optionLabel("A-01", "3"))).toBeOnTheScreen();
    await user.press(screen.getByText(EX.optionLabel("A-02", "1,5")));
    await waitFor(() => expect(http.history.put).toHaveLength(1));
    expect(JSON.parse(String(http.history.put[0]?.data))).toEqual({ locationCode: "A-02" });
  });

  it("says so when no bin takes the carton", async () => {
    http.onGet(`${BASE}/bin-options`).reply(200, [
      {
        putawayTaskId: "t-1",
        lpn: "LPN-1",
        assignedLocationCode: null,
        cartonVolumeM3: 0.1,
        options: [],
      },
    ]);
    const user = await openMine(onRoute);
    await user.press(screen.getByRole("button", { name: PT.reassign("LPN-1") }));
    expect(await screen.findByText(EX.noBin)).toBeOnTheScreen();
    expect(http.history.put).toHaveLength(0);
  });
});

describe("putaway trip — not mine or ended", () => {
  it("a manager may close another worker's trip, nothing else", async () => {
    http.onGet(BASE).reply(200, trip({ cartons: [tripCarton()] }));
    http.onPost(`${BASE}/forced-closure`).reply(200, trip({ status: "CLOSED" }));
    await renderRoutes(
      { "inbound/putaway/trips/trip-1": TripById },
      MANAGER,
      "/inbound/putaway/trips/trip-1",
    );
    const user = userEvent.setup();
    expect(await screen.findByText(L.notMine)).toBeOnTheScreen();
    expect(screen.queryByLabelText(L.load.field)).toBeNull();
    await user.press(screen.getByRole("button", { name: L.close.force }));
    await user.press(await screen.findByRole("button", { name: L.close.force }));
    await waitFor(() =>
      expect(http.history.post.map((r) => r.url)).toEqual([`${BASE}/forced-closure`]),
    );
  });

  it("a worker sees another worker's trip read only", async () => {
    http.onGet(BASE).reply(200, trip());
    await renderRoutes(
      { "inbound/putaway/trips/trip-1": TripById },
      WORKER,
      "/inbound/putaway/trips/trip-1",
    );
    expect(await screen.findByText(L.notMine)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: L.close.force })).toBeNull();
  });

  it.each(["COMPLETED", "CLOSED"] as const)("a %s trip has no action", async (status) => {
    await openMine(mine({ status }));
    expect(screen.getByText(L.ended[status])).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: L.close.action })).toBeNull();
    expect(screen.queryByLabelText(B.binField.label)).toBeNull();
  });
});
