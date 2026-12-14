import { screen } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { FULFILLMENT_DISPATCH_PERMISSIONS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { apiLoad } from "../__fixtures__/load";
import { documentPack } from "../__fixtures__/pack";
import { LoadStationScreen } from "../components/LoadStationScreen";

import type { Load } from "../types";

const D = UI_LABELS.shipping.load;
const LL = MOBILE_LABELS.loads;
const http = new MockAdapter(api);
const READ = [SHIPMENT_PERMISSIONS.viewPage, SHIPMENT_PERMISSIONS.read];
const STAFF = [...READ, FULFILLMENT_DISPATCH_PERMISSIONS.update];
const writes = () => [...http.history.post, ...http.history.put, ...http.history.delete];

/** A vehicle whose pack was printed on the web: on the old screen nothing blocked its handover. */
const booked = (patch: Partial<Load> = {}) =>
  apiLoad({
    status: "VEHICLE_BOOKED",
    loadingStartedAt: undefined,
    documentPack: documentPack(),
    ...patch,
  });

async function open(load: Load = booked(), permissions: readonly string[] = STAFF) {
  http.onGet(`/fulfillment/loads/${encodeURIComponent(load.loadId)}`).reply(200, load);
  return renderRoutes(
    { "fulfillment/loads/[id]/index": () => <LoadStationScreen id={load.loadId} /> },
    permissions,
    MOBILE_ROUTES.loads.detail(load.loadId),
  );
}

beforeEach(() => {
  http.reset();
});

// NC-1b: the plan's vehicle, read only
describe("load: the vehicle, read only", () => {
  it("shows the vehicle type, the cargo box in mm, the payload, the plate and the driver", async () => {
    await open(booked());
    expect(await screen.findByText(LL.vehicleType)).toBeOnTheScreen();
    expect(screen.getByText("Xe tải 1,25 tấn")).toBeOnTheScreen();
    expect(screen.getByText(LL.cargoBoxValue(3100, 1650, 1700))).toBeOnTheScreen();
    expect(screen.getByText(LL.payloadValue(1250))).toBeOnTheScreen();
    expect(screen.getByText("51C-628.14")).toBeOnTheScreen();
    expect(screen.getByText("Lê Văn Xế")).toBeOnTheScreen();
    expect(screen.getByText(LL.onWeb)).toBeOnTheScreen();
  });

  // P4 (owner, 11/12/2026, impl-giao-p2-mobile-cu): the booking parts left the app — no waybill, no booking note
  it("shows no booking parts: no waybill number, no booking note", async () => {
    await open(booked({ waybillNo: "SFC-HAN-261204-007-7" }));
    await screen.findByText(LL.vehicleType);
    expect(screen.queryByText("SFC-HAN-261204-007-7")).toBeNull();
    expect(screen.queryByText("Tài xế gọi trước 30 phút")).toBeNull();
    // The web dropped the booking labels with the booking (XR-2); the old waybill row title must not show either
    expect(screen.queryByText("Mã vận đơn")).toBeNull();
  });

  it("a vehicle not assigned yet says so on the plate row", async () => {
    await open(
      apiLoad({
        status: "PLANNED",
        vehicle: undefined,
        vehiclePlate: undefined,
        driverName: undefined,
      }),
    );
    await screen.findByText(LL.plate);
    expect(screen.queryByText(LL.vehicleType)).toBeNull();
    expect(screen.getByText(LL.notAssigned)).toBeOnTheScreen();
  });
});

// Backend phải re-check (DispatchController: fulfillment-shipments:READ)
describe("load: gating — the warehouse does trips on the web only (P4)", () => {
  it("view page only: says so and loads nothing", async () => {
    await open(booked(), [SHIPMENT_PERMISSIONS.viewPage]);
    expect(await screen.findByText(LL.noRead)).toBeOnTheScreen();
    expect(http.history.get).toHaveLength(0);
  });

  it.each([
    ["read only", READ],
    ["read + dispatch update", STAFF],
  ])(
    "%s: the load and its lots, no handover button, no Thử quét, nothing written",
    async (_, permissions) => {
      await open(booked(), permissions);
      expect(await screen.findByText(D.shipmentsTitle)).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: D.actions.handover })).toBeNull();
      expect(screen.queryByRole("button", { name: /bắt đầu xếp|gỡ lô|đặt xe|in bộ/i })).toBeNull();
      expect(screen.queryByRole("search")).toBeNull();
      expect(writes()).toEqual([]);
    },
  );
});
