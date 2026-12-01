import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  FULFILLMENT_DISPATCH_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  SHIPPING_FIELD_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { blockedOrder } from "../__fixtures__/ftl-load";
import { LOAD_ID, apiLoad, loadShipment, parcel } from "../__fixtures__/load";
import { LoadHandoverScreen } from "../components/LoadHandoverScreen";
import { useRejectedScansStore } from "../rejected-scans-store";

import type { Load } from "../types";

const H = UI_LABELS.shipping.handover;
const M = UI_LABELS.shipping.load.handoverMissing;
const http = new MockAdapter(api);
const STAFF = [
  SHIPMENT_PERMISSIONS.viewPage,
  SHIPMENT_PERMISSIONS.read,
  FULFILLMENT_DISPATCH_PERMISSIONS.update,
];
const HANDOVER = `/fulfillment/loads/${LOAD_ID}/handover`;

/** LOADING, every parcel on the truck, waybill and driver known: nothing blocks. */
const ready = (patch: Partial<Load> = {}) =>
  apiLoad({
    shipments: [
      loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true)]),
      loadShipment("SO-2-S1", [parcel("PKG-SO-2-1", true), parcel("PKG-SO-2-2", true)]),
    ],
    ...patch,
  });

async function open(load: Load = ready()) {
  http.onGet(`/fulfillment/loads/${LOAD_ID}`).reply(200, load);
  const view = await renderRoutes(
    {
      "fulfillment/loads/[id]/index": () => null,
      "fulfillment/loads/[id]/handover": () => <LoadHandoverScreen id={LOAD_ID} />,
    },
    STAFF,
    MOBILE_ROUTES.loads.handover(LOAD_ID),
  );
  return { ...view, user: userEvent.setup() };
}

const submit = () => screen.getByRole("button", { name: H.title });

beforeEach(() => {
  http.reset();
  useRejectedScansStore.setState({ byLoad: {} });
});

describe("handover form", () => {
  it("sends the load's version and the signed paper, without the driver name", async () => {
    http.onPost(HANDOVER).reply(200, ready({ status: "DISPATCHED" }));
    const { user } = await open();
    await user.type(await screen.findByLabelText(H.representative), "Nguyễn Văn Ký");
    await user.press(screen.getByRole("checkbox", { name: H.signedConfirm }));
    await user.press(submit());
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    const body = JSON.parse(String(http.history.post[0]?.data)) as Record<string, unknown>;
    expect(body).toMatchObject({
      version: 4,
      carrierRepresentative: "Nguyễn Văn Ký",
      signed: true,
    });
    expect(body).not.toHaveProperty("driverName");
  });

  // 400 HANDOVER_NOT_SIGNED on the BE: stopped in the form
  it("asks for both signatures before sending", async () => {
    const { user } = await open();
    await user.type(await screen.findByLabelText(H.representative), "Nguyễn Văn Ký");
    await user.press(submit());
    expect(await screen.findByText(SHIPPING_FIELD_MESSAGES.signedRequired)).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("names the lot the BE refused", async () => {
    http.onPost(HANDOVER).reply(409, {
      success: false,
      errorCode: "SHIPMENT_NOT_READY",
      message: "Lô chưa sẵn sàng",
      fieldErrors: [{ field: "shipmentCode", message: "SO-2-S1" }],
    });
    const { user } = await open();
    await user.type(await screen.findByLabelText(H.representative), "Nguyễn Văn Ký");
    await user.press(screen.getByRole("checkbox", { name: H.signedConfirm }));
    await user.press(submit());
    expect(await screen.findByText(/^Lô SO-2-S1: /)).toBeOnTheScreen();
  });

  it("reminds the parcels whose scan failed", async () => {
    useRejectedScansStore.getState().add(LOAD_ID, ["PKG-X-9"], UI_LABELS.shipping.scan.notSent);
    await open();
    expect(await screen.findByText(new RegExp(`${H.rejectedPending} PKG-X-9`))).toBeOnTheScreen();
  });

  // docs 09 BR-23: no handover without the carrier's waybill number
  it("locks the handover without a waybill (BR-23)", async () => {
    await open(ready({ waybillNo: undefined }));
    expect(await screen.findByText(M.waybill)).toBeOnTheScreen();
    expect(submit()).toBeDisabled();
  });

  // docs 09 BR-04: an order whose payment due before delivery is not collected cannot leave
  it("locks the handover while an order is not cleared to leave (BR-04)", async () => {
    await open(ready({ handoverWarnings: [blockedOrder()] }));
    expect(await screen.findByText(/^SO-2: /)).toBeOnTheScreen();
    expect(submit()).toBeDisabled();
  });

  it("locks the handover until the driver is entered on the web", async () => {
    await open(ready({ driverName: undefined }));
    expect(await screen.findByText(MOBILE_LABELS.loads.driverOnWeb)).toBeOnTheScreen();
    expect(submit()).toBeDisabled();
  });
});
