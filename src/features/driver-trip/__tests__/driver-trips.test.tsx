/**
 * "Chuyến của tôi" (P4): the list and one trip, mounted as routes with the real data layer; only the BE is stood in for
 * (`axios-mock-adapter` on `/driver/trips`, shaped by the P4 API contract).
 */
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { Linking } from "react-native";
import { toast as sonner } from "sonner-native";

import {
  DRIVER_TRIP_ERROR_MESSAGES as E,
  DRIVER_TRIP_LABELS as L,
  DRIVER_TRIP_LINKS,
  MOBILE_LABELS,
  MOBILE_ROUTES,
} from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { SKELETON_CARD_TEST_ID } from "@/components/shared/ListSkeleton";

import { renderRoutes } from "@/test/render-route";

import { TRIP_ID, onTheRoad, readyToReturn, trip, tripRow } from "../__fixtures__/trip";
import { DriverTripDetailScreen } from "../components/DriverTripDetailScreen";
import { DriverTripListScreen } from "../components/DriverTripListScreen";

import type { DriverTripDetail } from "../types";

const http = new MockAdapter(api);
// BE seed codes written out, so a screen reading the wrong constant fails here.
const VIEW = ["driver-trips:VIEW_PAGE", "driver-trips:READ"];
const DRIVER = [...VIEW, "driver-trips:UPDATE"];
const LIST = "/driver/trips";
const DETAIL = `/driver/trips/${TRIP_ID}`;
const posts = () =>
  http.history.post.map((r) => ({ url: r.url, body: JSON.parse(String(r.data)) }));
const detailGets = () => http.history.get.filter((r) => r.url === DETAIL).length;

/** The first / last match, or a failure naming what was missing. */
function nth<T>(items: readonly T[], index: number): T {
  const item = items.at(index);
  if (item === undefined) throw new Error(`no element at ${index}`);
  return item;
}

const routes = {
  "driver/index": DriverTripListScreen,
  "driver/[id]": () => <DriverTripDetailScreen id={TRIP_ID} />,
};

async function openList(
  permissions: readonly string[] = DRIVER,
  url: string = MOBILE_ROUTES.hubs.driver,
) {
  const view = await renderRoutes(routes, permissions, url);
  return { ...view, user: userEvent.setup() };
}

async function openTrip(detail: DriverTripDetail, permissions: readonly string[] = DRIVER) {
  http.onGet(DETAIL).reply(200, detail);
  const view = await renderRoutes(routes, permissions, MOBILE_ROUTES.driverTrips.detail(TRIP_ID));
  await screen.findByText(L.stopsTitle);
  return { ...view, user: userEvent.setup() };
}

beforeEach(() => {
  http.reset();
  jest.clearAllMocks();
});

describe("Chuyến của tôi — list", () => {
  it("shows the skeleton first, then my trips with code, plate, stops and the driver's status", async () => {
    let release: () => void = () => undefined;
    const rows = [
      tripRow(),
      tripRow({ loadId: "load-2", code: "CX-HCM-0002", status: "ASSIGNED" }),
    ];
    http.onGet(LIST).reply(() => new Promise((resolve) => (release = () => resolve([200, rows]))));
    await openList();
    expect((await screen.findAllByTestId(SKELETON_CARD_TEST_ID)).length).toBeGreaterThan(0);
    release();
    expect(await screen.findByText("CX-HCM-0001")).toBeOnTheScreen();
    expect(screen.getAllByText("51C-123.45 · Xe tải 2,5 tấn")).toHaveLength(2);
    expect(screen.getAllByText("2 điểm giao · 12 thùng")).toHaveLength(2);
    expect(screen.getByText("Đang chạy")).toBeOnTheScreen();
    expect(screen.getByText("Đã phân xe")).toBeOnTheScreen();
    expect(http.history.get[0]?.params).toEqual({ scope: "current" });
  });

  it("switches to the done group (back at the warehouse) through the route", async () => {
    http
      .onGet(LIST)
      .reply((config) => [
        200,
        config.params?.scope === "done"
          ? [tripRow({ status: "COMPLETED", completedAt: "2026-12-10T09:00:00Z" })]
          : [],
      ]);
    const { user } = await openList();
    expect(await screen.findByText(L.empty.current)).toBeOnTheScreen();
    await user.press(screen.getByRole("tab", { name: L.scope.done }));
    expect(await screen.findByText("Đã về kho")).toBeOnTheScreen();
    expect(http.history.get.at(-1)?.params).toEqual({ scope: "done" });
  });

  it("each group has its own empty state", async () => {
    http.onGet(LIST).reply(200, []);
    await openList(DRIVER, `${MOBILE_ROUTES.hubs.driver}?scope=done`);
    expect(await screen.findByText(L.empty.done)).toBeOnTheScreen();
    expect(screen.queryByText(L.empty.current)).toBeNull();
  });

  it("a failed load shows the error with a retry", async () => {
    http.onGet(LIST).reply(500, { success: false, errorCode: "INTERNAL_ERROR" });
    await openList();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  // Backend phải re-check (driver-trips:READ)
  it("without driver-trips:READ says so and asks nothing", async () => {
    await openList(["driver-trips:VIEW_PAGE"]);
    expect(await screen.findByText(L.noRead)).toBeOnTheScreen();
    expect(http.history.get).toHaveLength(0);
  });

  it("opens a trip", async () => {
    http.onGet(LIST).reply(200, [tripRow()]);
    http.onGet(DETAIL).reply(200, trip());
    const { user } = await openList();
    await user.press(await screen.findByText("CX-HCM-0001"));
    expect(screen).toHavePathname(MOBILE_ROUTES.driverTrips.detail(TRIP_ID));
  });
});

describe("Chuyến của tôi — one trip", () => {
  it("shows the stops: customer, address with a map button, receiver with a call button, cartons by SKU", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const { user } = await openTrip(trip());
    expect(screen.getByText("Công ty An Phát")).toBeOnTheScreen();
    expect(screen.getAllByText(L.line("SKU-A", "Thùng carton 5 lớp"))).toHaveLength(2);
    await user.press(
      nth(screen.getAllByRole("button", { name: L.openMap("12 Lê Lợi, Quận 1, TP.HCM") }), 0),
    );
    expect(openURL).toHaveBeenLastCalledWith(DRIVER_TRIP_LINKS.map("12 Lê Lợi, Quận 1, TP.HCM"));
    await user.press(nth(screen.getAllByRole("button", { name: L.call("Chị Lan") }), 0));
    expect(openURL).toHaveBeenLastCalledWith("tel:0901234567");
    openURL.mockRestore();
  });

  it("ASSIGNED is read only: the note that the warehouse hands over first, no button", async () => {
    await openTrip(trip({ status: "ASSIGNED", canDepart: false }));
    expect(screen.getByText(L.notes.assigned)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: L.actions.depart })).toBeNull();
    expect(screen.queryByRole("button", { name: L.actions.arrive })).toBeNull();
    expect(screen.queryByRole("button", { name: L.actions.return })).toBeNull();
  });

  // BR-51 (docs 09 §4.5): DEPARTED with the trip's version; the trip reloads after it
  it("Rời kho sends the version and reloads the trip", async () => {
    http.onPost(`${DETAIL}/departed`).reply(200, onTheRoad({ version: 4 }));
    const { user } = await openTrip(trip());
    const before = detailGets();
    await user.press(screen.getByRole("button", { name: L.actions.depart }));
    await waitFor(() =>
      expect(posts()).toEqual([{ url: `${DETAIL}/departed`, body: { version: 3 } }]),
    );
    await waitFor(() => expect(detailGets()).toBeGreaterThan(before));
    expect(sonner.success).toHaveBeenCalledWith(L.toast.departed);
  });

  // BR-51: ARRIVED once per stop, after DEPARTED; BR-55: "Về kho" locked while shipments are HANDED_OVER
  it("on the road: Đã tới nơi on each stop, Về kho locked with the pending stops listed", async () => {
    http.onPost(`${DETAIL}/shipments/shp-1/arrived`).reply(200, onTheRoad({ version: 4 }));
    const { user } = await openTrip(onTheRoad());
    const arrive = screen.getAllByRole("button", { name: L.actions.arrive });
    expect(arrive).toHaveLength(2);
    expect(screen.getByRole("button", { name: L.actions.return })).toBeDisabled();
    expect(screen.getByText(L.notes.returnBlocked(["SHP-0001", "SHP-0002"]))).toBeOnTheScreen();

    await user.press(nth(arrive, 0));
    await waitFor(() =>
      expect(posts()).toEqual([{ url: `${DETAIL}/shipments/shp-1/arrived`, body: { version: 3 } }]),
    );
  });

  it("a stop already reached shows when, and no button", async () => {
    const base = onTheRoad();
    await openTrip(
      onTheRoad({
        stops: base.stops.map((s, i) =>
          i === 0 ? { ...s, canArrive: false, arrivedAt: "2026-12-11T04:00:00Z" } : s,
        ),
      }),
    );
    expect(screen.getAllByRole("button", { name: L.actions.arrive })).toHaveLength(1);
    expect(screen.getByText(/Đã tới nơi lúc/)).toBeOnTheScreen();
  });

  // BR-55: every stop has its result → "Về kho" asks first, then sends the version
  it("Về kho goes through the confirm sheet", async () => {
    const completed = readyToReturn({ status: "COMPLETED", canReturn: false, version: 5 });
    http.onPost(`${DETAIL}/returned`).reply(() => {
      // From now on the BE has the trip back at the warehouse: the reload after the action reads it.
      http.onGet(DETAIL).reply(200, completed);
      return [200, completed];
    });
    const { user } = await openTrip(readyToReturn());
    await user.press(screen.getByRole("button", { name: L.actions.return }));
    expect(await screen.findByText(L.confirmReturn.title)).toBeOnTheScreen();
    expect(posts()).toEqual([]);
    expect(screen.getByText(L.confirmReturn.description)).toBeOnTheScreen();
    // The sheet's own confirm button (the bar's one sits behind the sheet, hidden from queries).
    await user.press(nth(screen.getAllByRole("button", { name: L.actions.return }), -1));
    await waitFor(() =>
      expect(posts()).toEqual([{ url: `${DETAIL}/returned`, body: { version: 3 } }]),
    );
    expect(await screen.findByText(L.notes.completed)).toBeOnTheScreen();
  });

  it("a completed trip has no mutating button", async () => {
    await openTrip(
      readyToReturn({ status: "COMPLETED", canReturn: false, completedAt: "2026-12-11T09:00:00Z" }),
    );
    expect(screen.getByText(L.notes.completed)).toBeOnTheScreen();
    for (const name of [L.actions.depart, L.actions.arrive, L.actions.return]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
  });

  // Backend phải re-check (driver-trips:UPDATE): read only sees the trip, never a milestone button
  it("read only: the trip without any milestone button", async () => {
    await openTrip(onTheRoad(), VIEW);
    expect(screen.getByText(L.notes.noUpdate)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: L.actions.arrive })).toBeNull();
    expect(screen.queryByRole("button", { name: L.actions.return })).toBeNull();
  });

  it("OPTIMISTIC_LOCK: says the trip changed and reloads it", async () => {
    http.onPost(`${DETAIL}/departed`).reply(409, { success: false, errorCode: "OPTIMISTIC_LOCK" });
    const { user } = await openTrip(trip());
    const before = detailGets();
    await user.press(screen.getByRole("button", { name: L.actions.depart }));
    await waitFor(() => expect(sonner.error).toHaveBeenCalledWith(E.OPTIMISTIC_LOCK));
    await waitFor(() => expect(detailGets()).toBeGreaterThan(before));
  });

  it("TRACKING_MILESTONE_ALREADY_RECORDED: no error, the trip just reloads", async () => {
    http
      .onPost(`${DETAIL}/departed`)
      .reply(409, { success: false, errorCode: "TRACKING_MILESTONE_ALREADY_RECORDED" });
    const { user } = await openTrip(trip());
    const before = detailGets();
    await user.press(screen.getByRole("button", { name: L.actions.depart }));
    await waitFor(() => expect(detailGets()).toBeGreaterThan(before));
    expect(sonner.error).not.toHaveBeenCalled();
  });

  it("someone else's trip (404 LOAD_NOT_FOUND) shows the not-found state", async () => {
    http.onGet(DETAIL).reply(404, { success: false, errorCode: "LOAD_NOT_FOUND" });
    await renderRoutes(routes, DRIVER, MOBILE_ROUTES.driverTrips.detail(TRIP_ID));
    expect(await screen.findByText(MOBILE_LABELS.notFoundTitle)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: L.actions.depart })).toBeNull();
  });
});
