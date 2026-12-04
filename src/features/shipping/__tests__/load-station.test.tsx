import { screen, userEvent } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  FULFILLMENT_DISPATCH_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  SHIPPING_ERROR_MESSAGES,
  UI_LABELS,
} from "@/constants";
import {
  CARTON_PRINT_LABELS as P,
  HANDOVER_PACK_LABELS as H,
  MOBILE_LABELS,
  MOBILE_ROUTES,
} from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";

import { renderRoutes } from "@/test/render-route";

import { blockedOrder, ftlLoad, pendingUnload } from "../__fixtures__/ftl-load";
import { LOAD_ID, apiLoad, loadShipment, parcel } from "../__fixtures__/load";
import { documentPack } from "../__fixtures__/pack";
import { LoadStationScreen } from "../components/LoadStationScreen";

import type { Load } from "../types";

const D = UI_LABELS.shipping.load;
const http = new MockAdapter(api);
const READ = [SHIPMENT_PERMISSIONS.viewPage, SHIPMENT_PERMISSIONS.read];
const STAFF = [...READ, FULFILLMENT_DISPATCH_PERMISSIONS.update];
const PREVIEW = `/fulfillment/loads/${LOAD_ID}/scan-preview`;
const writes = () => [...http.history.post, ...http.history.put, ...http.history.delete];

/** A booked vehicle the pack of which was printed on the web: nothing blocks the handover. */
const booked = (patch: Partial<Load> = {}) =>
  apiLoad({
    status: "VEHICLE_BOOKED",
    loadingStartedAt: undefined,
    documentPack: documentPack(),
    ...patch,
  });

async function open(load: Load = booked(), permissions: readonly string[] = STAFF) {
  http.onGet(`/fulfillment/loads/${encodeURIComponent(load.loadId)}`).reply(200, load);
  const view = await renderRoutes(
    {
      "fulfillment/loads/[id]/index": () => <LoadStationScreen id={load.loadId} />,
      "fulfillment/loads/[id]/handover": () => null,
    },
    permissions,
    MOBILE_ROUTES.loads.detail(load.loadId),
  );
  return { ...view, user: userEvent.setup() };
}

const scan = (user: ReturnType<typeof userEvent.setup>, code: string) =>
  user.type(screen.getByLabelText(P.tryScan.label), code, { submitEditing: true });

beforeEach(() => {
  http.reset();
});

describe("load: Thử quét (BE-2: reads, writes nothing, loads nothing)", () => {
  it("asks the BE what the code is and says it in one line; no parcel is loaded, nothing is written", async () => {
    http.onGet(PREVIEW).reply(200, {
      kind: "LABEL",
      code: "SO-1-C1-V1",
      scannedVersion: 1,
      currentVersion: 1,
      current: true,
      orderNumber: "SO-1",
      packageNo: 1,
      inThisContext: true,
    });
    const { user } = await open();
    await scan(user, "SO-1-C1-V1");
    expect(await screen.findByText("Nhãn C1-V1 · đơn SO-1 · xe này")).toBeOnTheScreen();
    expect(http.history.get.find((r) => r.url === PREVIEW)?.params).toEqual({ code: "SO-1-C1-V1" });
    expect(writes()).toEqual([]);
  });

  it("a carton of another vehicle and an unknown code", async () => {
    http
      .onGet(PREVIEW)
      .replyOnce(200, {
        kind: "LABEL",
        packageNo: 2,
        currentVersion: 1,
        loadCode: "LD-F002",
        inThisContext: false,
      })
      .onGet(PREVIEW)
      .reply(200, { kind: "UNKNOWN" });
    const { user } = await open();
    await scan(user, "A");
    expect(await screen.findByText("Nhãn C2-V1 · Kiện xe khác (LD-F002)")).toBeOnTheScreen();
    await scan(user, "B");
    expect(await screen.findByText(P.tryScan.unknown)).toBeOnTheScreen();
    expect(writes()).toEqual([]);
  });

  // NC-2: the waybill number of a vehicle can be typed or scanned here too
  it("a waybill number: green on its own load, red naming another load", async () => {
    http
      .onGet(PREVIEW)
      .replyOnce(200, { kind: "WAYBILL", code: "SFC-HAN-261204-007-7", loadCode: LOAD_ID })
      .onGet(PREVIEW)
      .reply(200, { kind: "WAYBILL", code: "SFC-HAN-261204-008-5", loadCode: "LD-F002" });
    const { user } = await open();
    await scan(user, "SFC-HAN-261204-007-7");
    expect(await screen.findByText(P.tryScan.waybillOfThisLoad)).toBeOnTheScreen();
    await scan(user, "SFC-HAN-261204-008-5");
    expect(await screen.findByText(P.tryScan.waybillOfLoad("LD-F002"))).toBeOnTheScreen();
    expect(writes()).toEqual([]);
  });

  it("a waybill number with a wrong check digit is said in the scan line (400 WAYBILL_CHECK_DIGIT_INVALID)", async () => {
    http.onGet(PREVIEW).reply(400, { success: false, errorCode: "WAYBILL_CHECK_DIGIT_INVALID" });
    const { user } = await open();
    await scan(user, "SFC-HAN-261204-007-1");
    expect(
      await screen.findByText(SHIPPING_ERROR_MESSAGES.WAYBILL_CHECK_DIGIT_INVALID),
    ).toBeOnTheScreen();
  });

  it("a lost send says to scan again", async () => {
    http.onGet(PREVIEW).reply(503, { success: false });
    const { user } = await open();
    await scan(user, "A");
    expect(await screen.findByText(P.tryScan.notSent)).toBeOnTheScreen();
  });

  it("is there while the goods are still here (booked, old loading), not for a planned or sent vehicle", async () => {
    await open(booked());
    expect(await screen.findByLabelText(P.tryScan.label)).toBeOnTheScreen();
  });

  it("no scan field on a dispatched vehicle", async () => {
    await open(apiLoad({ status: "DISPATCHED" }));
    expect(await screen.findByText(D.noActions.dispatched)).toBeOnTheScreen();
    expect(screen.queryByLabelText(P.tryScan.label)).toBeNull();
  });
});

// NC-1 / NC-1b / NC-2 (04/12/2026): a booking names no carrier; the station shows the plan's vehicle, read only, and the system's number
describe("load: the vehicle, the plate, the waybill number (no carrier)", () => {
  const LL = MOBILE_LABELS.loads;

  it("shows the vehicle type, the cargo box in mm, the payload, the plate, the driver, the waybill number and the booking note", async () => {
    await open(booked({ waybillNo: "SFC-HAN-261204-007-7" }));
    expect(await screen.findByText(LL.vehicleType)).toBeOnTheScreen();
    expect(screen.getByText("Xe tải 1,25 tấn")).toBeOnTheScreen();
    expect(screen.getByText(LL.cargoBox)).toBeOnTheScreen();
    expect(screen.getByText(LL.cargoBoxValue(3100, 1650, 1700))).toBeOnTheScreen();
    expect(screen.getByText(LL.payloadValue(1250))).toBeOnTheScreen();
    expect(screen.getByText("51C-628.14")).toBeOnTheScreen();
    expect(screen.getByText("Lê Văn Xế")).toBeOnTheScreen();
    expect(screen.getByText("SFC-HAN-261204-007-7")).toBeOnTheScreen();
    expect(screen.getByText(LL.bookingNote)).toBeOnTheScreen();
    expect(screen.getByText("Tài xế gọi trước 30 phút")).toBeOnTheScreen();
  });

  it("no carrier row, whatever the BE still sends; the vehicle is read only (nothing to edit here)", async () => {
    await open(booked({ ...{ carrierName: "Giao Hàng Nhanh" } } as Partial<Load>), STAFF);
    await screen.findByText(LL.vehicleType);
    expect(screen.queryByText(/hãng/i)).toBeNull();
    expect(screen.queryByText("Giao Hàng Nhanh")).toBeNull();
    expect(screen.queryByRole("button", { name: /loại xe/i })).toBeNull();
  });

  it("no plan vehicle and no note: those rows are left out; a vehicle not booked says so on the plate row", async () => {
    await open(
      apiLoad({
        status: "PLANNED",
        vehicle: undefined,
        bookingNote: undefined,
        vehiclePlate: undefined,
        driverName: undefined,
        waybillNo: undefined,
      }),
    );
    await screen.findByText(LL.plate);
    expect(screen.queryByText(LL.vehicleType)).toBeNull();
    expect(screen.queryByText(LL.cargoBox)).toBeNull();
    expect(screen.queryByText(LL.bookingNote)).toBeNull();
    expect(screen.getByText(UI_LABELS.shipping.ftl.booking.notBooked)).toBeOnTheScreen();
  });
});

// Backend phải re-check (DispatchController: fulfillment-shipments:READ, fulfillment-dispatch:UPDATE)
describe("load: gating", () => {
  it("view page only: says so and loads nothing", async () => {
    await open(booked(), [SHIPMENT_PERMISSIONS.viewPage]);
    expect(await screen.findByText(MOBILE_LABELS.loads.noRead)).toBeOnTheScreen();
    expect(http.history.get).toHaveLength(0);
  });

  it("read only: the load and Thử quét, no handover button", async () => {
    await open(booked(), READ);
    expect(await screen.findByLabelText(P.tryScan.label)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: D.actions.handover })).toBeNull();
  });

  it("read + dispatch update: the handover button from a BOOKED vehicle", async () => {
    await open(booked(), STAFF);
    expect(await screen.findByRole("button", { name: D.actions.handover })).toBeEnabled();
  });

  it("no 'Bắt đầu xếp xe' (booked truck) and no scan-to-load; no 'Gỡ lô khỏi xe' on mobile", async () => {
    await open(ftlLoad({ documentPack: documentPack() }));
    await screen.findByRole("button", { name: D.actions.handover });
    expect(screen.queryByRole("button", { name: /bắt đầu xếp/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /bắt đầu xếp/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /gỡ lô/i })).toBeNull();
    expect(screen.queryByLabelText(/quét mã nhãn vận chuyển/i)).toBeNull();
  });

  it("pending unloads: the note to unload on the web, no scan field", async () => {
    await open(apiLoad({ pendingUnloads: [pendingUnload("PKG-SO-9-1")] }));
    expect(await screen.findByText(MOBILE_LABELS.loads.unloadOnWeb)).toBeOnTheScreen();
    expect(screen.queryByLabelText(P.tryScan.label)).toBeNull();
  });
});

describe("load: the pack of documents as the web printed it (text only, MOB-LINK)", () => {
  it("shows who printed it and when", async () => {
    await open(booked());
    expect(
      await screen.findByText(
        H.printedLine(formatDateTime("2026-12-04T03:00:00Z"), "Nhân viên kho"),
      ),
    ).toBeOnTheScreen();
  });

  it("no pack: 'In bộ chứng từ trên web trước' on the card and under the locked button; no link, no print button", async () => {
    await open(booked({ documentPack: null }));
    const button = await screen.findByRole("button", { name: D.actions.handover });
    expect(button).toBeDisabled();
    expect(screen.getAllByText(H.notPrinted).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button", { name: /in bộ chứng từ|tải|in lại/i })).toBeNull();
  });

  it("pack out of date: 'Chuyến đã đổi — in lại trên web', handover locked", async () => {
    await open(booked({ documentPack: documentPack({ current: false }) }));
    expect(await screen.findByRole("button", { name: D.actions.handover })).toBeDisabled();
    expect(screen.getAllByText(H.outdated).length).toBeGreaterThan(0);
  });
});

describe("load: handover lock (docs 09 BR-18)", () => {
  // docs 09 BR-23: no handover without the waybill number (the system makes it when the vehicle is booked)
  it("locks the handover without a waybill and says so under the button (BR-23)", async () => {
    await open(booked({ waybillNo: undefined }));
    expect(await screen.findByRole("button", { name: D.actions.handover })).toBeDisabled();
    expect(screen.getByText(new RegExp(H.missing.WAYBILL))).toBeOnTheScreen();
  });

  it("locks the handover without a driver or a plate", async () => {
    await open(booked({ driverName: undefined, vehiclePlate: undefined }));
    expect(await screen.findByRole("button", { name: D.actions.handover })).toBeDisabled();
    expect(screen.getByText(new RegExp(H.missing.DRIVER))).toBeOnTheScreen();
    expect(screen.getByText(new RegExp(H.missing.PLATE))).toBeOnTheScreen();
  });

  it("locks the handover while a carton's label is to be printed again, naming it", async () => {
    await open(
      booked({
        shipments: [loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", false, { needsReprint: true })])],
      }),
    );
    expect(await screen.findByRole("button", { name: D.actions.handover })).toBeDisabled();
    expect(screen.getByText(/Còn 1 thùng cần in lại nhãn: PKG-SO-1-1/)).toBeOnTheScreen();
  });

  // docs 09 BR-04: an order whose payment before delivery is not collected cannot leave
  it("locks the handover while an order is not cleared to leave (BR-04)", async () => {
    await open(booked({ handoverWarnings: [blockedOrder()] }));
    expect(await screen.findByRole("button", { name: D.actions.handover })).toBeDisabled();
    expect(screen.getByText(/SO-2:/)).toBeOnTheScreen();
  });

  it("opens the tick screen when nothing blocks — even though no parcel was scanned", async () => {
    const { user } = await open(booked());
    await user.press(await screen.findByRole("button", { name: D.actions.handover }));
    expect(screen).toHavePathname(MOBILE_ROUTES.loads.handover(LOAD_ID));
  });
});
