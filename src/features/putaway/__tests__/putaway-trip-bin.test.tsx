import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router, useLocalSearchParams } from "expo-router";

import { PUTAWAY_TRIP_LABELS as L, PUTAWAY_TRIP_PERMISSIONS as TP } from "@/constants";
import { MOBILE_LABELS, PUTAWAY_BIN_SCAN_LABELS as B } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { publishScan, subscribeScanFeedback } from "@/components/mobile/scan/scan-bus";

import { renderRoutes } from "@/test/render-route";

import { TripBinScreen } from "../components/TripBinScreen";

import { trip, tripCarton } from "./trip-fixtures";

const http = new MockAdapter(api);
const BASE = "/putaway-trips/trip-1";
const WORKER = [TP.viewPage, TP.read, TP.update];
const onRoute = trip({
  operatorId: "u-1",
  status: "IN_PROGRESS",
  cartons: [tripCarton({ assignedLocationCode: "A-01", stopSequence: 1, holding: true })],
  stops: [{ sequence: 1, locationCode: "A-01", lpns: ["LPN-1"] }],
});

function BinRoute() {
  const { tripId, code } = useLocalSearchParams<{ tripId: string; code: string }>();
  return <TripBinScreen tripId={tripId} code={code} />;
}

async function openBin(code = "A-01") {
  await renderRoutes(
    { "inbound/putaway/trip-bin": BinRoute },
    WORKER,
    `/inbound/putaway/trip-bin?tripId=trip-1&code=${code}`,
  );
  await screen.findByLabelText(B.lpnField.label);
  return userEvent.setup();
}

const scan = (user: ReturnType<typeof userEvent.setup>, code: string) =>
  user.type(screen.getByLabelText(B.lpnField.label), code, { submitEditing: true });

beforeEach(() => {
  http.reset();
  http.onGet(BASE).reply(200, onRoute);
});

// Scan by bin (owner, 2026-12-06): the bin's own screen; every LPN scanned here goes into it (docs 05 §4.5 step 15)
describe("putaway trip — one bin", () => {
  it("shows the bin and the cartons assigned to it", async () => {
    await openBin();
    expect(screen.getByRole("header", { name: B.title("A-01") })).toBeOnTheScreen();
    expect(screen.getByText(B.cartonsHere)).toBeOnTheScreen();
    expect(screen.getByText("LPN-1")).toBeOnTheScreen();
  });

  it("says when no carton is assigned to the bin", async () => {
    await openBin("A-09");
    expect(screen.getByText(B.noCartonsHere)).toBeOnTheScreen();
  });

  it("places each scanned carton into this bin", async () => {
    http.onPost(`${BASE}/placements`).reply(200, onRoute);
    const user = await openBin();
    await scan(user, "LPN-1");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      locationCode: "A-01",
      lpn: "LPN-1",
    });
    expect(typeof http.history.post[0]?.headers?.["Idempotency-Key"]).toBe("string");
    expect(await screen.findByText(L.place.placed("LPN-1", "A-01"))).toBeOnTheScreen();
  });

  it("says the trip is done with its last carton", async () => {
    http.onPost(`${BASE}/placements`).reply(200, { ...onRoute, status: "COMPLETED" });
    const user = await openBin();
    await scan(user, "LPN-1");
    expect(await screen.findByText(L.ended.COMPLETED)).toBeOnTheScreen();
  });

  // BR-09: the bin rules are the BE's — a refused carton is said and the bin stays for the next scan
  it("keeps the bin after a refusal and sends the next carton into it", async () => {
    http
      .onPost(`${BASE}/placements`)
      .replyOnce(422, { success: false, errorCode: "CARTON_DOES_NOT_FIT_BIN", message: "x" });
    http.onPost(`${BASE}/placements`).reply(200, onRoute);
    const user = await openBin();
    await scan(user, "LPN-OTHER");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    await scan(user, "LPN-1");
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(JSON.parse(String(http.history.post[1]?.data))).toEqual({
      locationCode: "A-01",
      lpn: "LPN-1",
    });
  });

  it("moves to another bin scanned here, sending nothing", async () => {
    const user = await openBin();
    await scan(user, "A-02");
    expect(await screen.findByRole("header", { name: B.title("A-02") })).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({ tripId: "trip-1", code: "A-02" });
    expect(http.history.post).toHaveLength(0);
  });

  it("only says which bin it is when the same bin is scanned again", async () => {
    const user = await openBin();
    await scan(user, "a-01");
    expect(await screen.findByText(B.sameBin("A-01"))).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  // Owner, 2026-12-04: the camera stays open and answers over it
  it("works from the continuous camera and answers over it", async () => {
    http.onPost(`${BASE}/placements`).reply(200, onRoute);
    const user = await openBin();
    const push = jest.spyOn(router, "push").mockImplementation(() => undefined);
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.openCamera }));
    const target = push.mock.calls[0]?.[0];
    const params = typeof target === "object" ? target.params : undefined;
    const requestId = String(params?.requestId);
    expect(params?.mode).toBe("continuous");
    push.mockRestore();
    const over: string[] = [];
    subscribeScanFeedback(requestId, (feedback) => over.push(feedback.message));
    await act(async () => publishScan(requestId, "LPN-1"));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    await waitFor(() => expect(over).toEqual([L.place.placed("LPN-1", "A-01")]));
  });
});
