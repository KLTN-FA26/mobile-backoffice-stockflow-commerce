/**
 * Ghi kết quả giao (P5): the trip's stop footer, the record screen and its submit, mounted as routes with the real data layer.
 * Only the BE (`axios-mock-adapter`, shaped by P5-api-contract) and the device files (`expo-file-system`: picker, digest, PUT)
 * are stood in for.
 */
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  DELIVERY_LABELS as D,
  DELIVERY_VALIDATION as V,
  MOBILE_ROUTES,
  PHOTO_LABELS as P,
} from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { CARTONS, arrivedTrip } from "../__fixtures__/delivery";
import { TRIP_ID } from "../__fixtures__/trip";
import { DeliveryRecordScreen } from "../components/DeliveryRecordScreen";
import { DriverTripDetailScreen } from "../components/DriverTripDetailScreen";

import type { DriverTripDetail } from "../types";

const mockUpload = jest.fn();
const mockPick = jest.fn();

jest.mock("expo-file-system", () => ({
  UploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
  File: class {
    static pickFileAsync(...args: unknown[]): unknown {
      return mockPick(...args);
    }
    size = 4096;
    digest = () => Promise.resolve("a".repeat(64));
    upload = (...args: unknown[]): unknown => mockUpload(...args);
  },
}));

const http = new MockAdapter(api);
const VIEW = ["driver-trips:VIEW_PAGE", "driver-trips:READ"];
const DRIVER = [...VIEW, "driver-trips:UPDATE"];
const DETAIL = `/driver/trips/${TRIP_ID}`;
const SHIPMENT = "shp-1";
const posts = () =>
  http.history.post.map((r) => ({ url: r.url, body: JSON.parse(String(r.data)) }));

const routes = {
  "driver/[id]/index": () => <DriverTripDetailScreen id={TRIP_ID} />,
  "driver/[id]/stops/[shipmentId]": () => (
    <DeliveryRecordScreen loadId={TRIP_ID} shipmentId={SHIPMENT} />
  ),
};

async function open(detail: DriverTripDetail, url: string, permissions = DRIVER) {
  http.onGet(DETAIL).reply(200, detail);
  http.onGet(`${DETAIL}/shipments/${SHIPMENT}/cartons`).reply(200, CARTONS);
  const view = await renderRoutes(routes, permissions, url);
  return { ...view, user: userEvent.setup() };
}

const stopUrl = MOBILE_ROUTES.driverTrips.stop(TRIP_ID, SHIPMENT);

beforeEach(() => {
  http.reset();
  jest.clearAllMocks();
});

describe("the trip page — Ghi kết quả, Ghi sự cố", () => {
  // Backend phải re-check (BR-50): the driver records a stop once arrived
  it("shows Ghi kết quả on the arrived stop and Ghi sự cố on the road, for the driver only", async () => {
    await open(arrivedTrip(), MOBILE_ROUTES.driverTrips.detail(TRIP_ID));
    expect(await screen.findAllByRole("button", { name: D.recordAction })).toHaveLength(1);
    expect(screen.getByRole("button", { name: D.incidentAction })).toBeOnTheScreen();
  });

  it("read only: neither button", async () => {
    await open(arrivedTrip(), MOBILE_ROUTES.driverTrips.detail(TRIP_ID), VIEW);
    expect(await screen.findByText("SHP-0001")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: D.recordAction })).toBeNull();
    expect(screen.queryByRole("button", { name: D.incidentAction })).toBeNull();
  });

  // BR-50: one record per shipment — a stop with a result shows it, no button
  it("a stop with a result shows it, read only", async () => {
    const base = arrivedTrip();
    const done = {
      ...base,
      stops: base.stops.map((s, i) =>
        i === 0
          ? { ...s, result: "DELIVERED_WITH_EXCEPTIONS" as const, receivedCartons: 2, refusedCartons: 1, missingCartons: 0 }
          : s,
      ),
    };
    await open(done, MOBILE_ROUTES.driverTrips.detail(TRIP_ID));
    expect(await screen.findByText(D.recorded.DELIVERED_WITH_EXCEPTIONS)).toBeOnTheScreen();
    expect(screen.getByText(D.counts(2, 1, 0))).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: D.recordAction })).toBeNull();
  });
});

describe("the record screen", () => {
  it("does not send without a result", async () => {
    const { user } = await open(arrivedTrip(), stopUrl);
    await user.press(await screen.findByRole("button", { name: D.submit }));
    expect(await screen.findByText(V.resultRequired)).toBeOnTheScreen();
    expect(posts()).toEqual([]);
  });

  // BR-50 (docs 09 §4.3 step 3): Giao đủ needs the POD; upload slot → PUT → record with the trip version
  it("Giao đủ: picks the POD, uploads it, records once, then shows the result read only", async () => {
    const recorded = arrivedTrip({ version: 4 });
    const after = {
      ...recorded,
      stops: recorded.stops.map((s, i) =>
        i === 0 ? { ...s, result: "DELIVERED" as const, canRecord: false, status: "DELIVERED" } : s,
      ),
    };
    http.onPost(`${DETAIL}/uploads`).reply(201, {
      uploadId: "up-1",
      uploadUrl: "https://store.example/up-1",
      headers: { "x-sig": "s" },
    });
    http.onPost(`${DETAIL}/shipments/${SHIPMENT}/delivery`).reply(() => {
      http.onGet(DETAIL).reply(200, after);
      return [200, after];
    });
    mockUpload.mockResolvedValue({ status: 200, body: "", headers: {} });
    mockPick.mockResolvedValue({
      canceled: false,
      result: [{ uri: "file:///picked/pod.pdf", name: "pod.pdf", type: "application/pdf" }],
    });

    const { user } = await open(arrivedTrip(), stopUrl);
    await user.press(await screen.findByRole("radio", { name: D.result.DELIVERED }));
    await user.press(screen.getByText(D.submit));
    expect(await screen.findByText(V.podCount)).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: P.pick }));
    expect(await screen.findByText(P.count(1, 5))).toBeOnTheScreen();
    await user.press(screen.getByText(D.submit));

    await waitFor(() =>
      expect(posts()).toEqual([
        {
          url: `${DETAIL}/uploads`,
          body: {
            kind: "POD",
            fileName: "pod.pdf",
            contentType: "application/pdf",
            sizeBytes: 4096,
            sha256: "a".repeat(64),
          },
        },
        {
          url: `${DETAIL}/shipments/${SHIPMENT}/delivery`,
          body: { result: "DELIVERED", version: 3, podUploadIds: ["up-1"] },
        },
      ]),
    );
    expect(mockUpload).toHaveBeenCalledWith("https://store.example/up-1", {
      httpMethod: "PUT",
      uploadType: 0,
      headers: { "x-sig": "s" },
    });
    expect(await screen.findByText(D.readOnly)).toBeOnTheScreen();
  });

  it("an exception shows every carton, received by default", async () => {
    const { user } = await open(arrivedTrip(), stopUrl);
    await user.press(await screen.findByRole("radio", { name: D.result.DELIVERED_WITH_EXCEPTIONS }));
    expect(await screen.findByText(D.counts(3, 0, 0))).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: D.carton("LBL-1") })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: D.carton("LPN0003") })).toBeOnTheScreen();
  });
});
