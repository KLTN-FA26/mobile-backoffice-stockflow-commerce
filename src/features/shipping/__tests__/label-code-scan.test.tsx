import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { FULFILLMENT_DISPATCH_PERMISSIONS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { CARTON_PAIR_LABELS as P, MOBILE_ROUTES } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { LOAD_ID, apiLoad, labelParcel, loadShipment } from "../__fixtures__/load";
import { LoadStationScreen } from "../components/LoadStationScreen";
import { useRejectedScansStore } from "../rejected-scans-store";
import { resetScanIds } from "../scan-ids";

import type { Load } from "../types";

const D = UI_LABELS.shipping.load;
const http = new MockAdapter(api);
const STAFF = [
  SHIPMENT_PERMISSIONS.viewPage,
  SHIPMENT_PERMISSIONS.read,
  FULFILLMENT_DISPATCH_PERMISSIONS.update,
];
const SCANS = `/fulfillment/loads/${LOAD_ID}/scans`;
const C1 = "SO-20261126-000001-C1";

const truck = (loaded: boolean, patch = {}): Load =>
  apiLoad({
    shipments: [loadShipment("SO-20261126-000001-S1", [labelParcel(C1, loaded, 2, patch)])],
  });

async function open(load: Load) {
  http.onGet(`/fulfillment/loads/${encodeURIComponent(load.loadId)}`).reply(200, load);
  await renderRoutes(
    {
      "fulfillment/loads/[id]/index": () => <LoadStationScreen id={load.loadId} />,
      "fulfillment/loads/[id]/handover": () => null,
    },
    STAFF,
    MOBILE_ROUTES.loads.detail(load.loadId),
  );
  return userEvent.setup();
}
const scan = (user: ReturnType<typeof userEvent.setup>, code: string) =>
  user.type(screen.getByLabelText(P.load.scanLabel), code, { submitEditing: true });

beforeEach(() => {
  http.reset();
  resetScanIds();
  useRejectedScansStore.setState({ byLoad: {} });
});

describe("loading station: shipping-label code (mục 6)", () => {
  it("accepts the code on the label: the truck lists the parcel under its label barcode", async () => {
    http.onPost(SCANS).reply(200, truck(true));
    const user = await open(truck(false));
    await scan(user, `${C1}-V2`);
    expect(
      await screen.findByText(`${C1}-V2 — ${UI_LABELS.shipping.scan.accepted} (1/1)`),
    ).toBeOnTheScreen();
  });

  it("an LPN is refused with its short sentence, and stays in the list to take off", async () => {
    http.onPost(SCANS).reply(409, { success: false, errorCode: "LOAD_SCAN_NEEDS_SHIPPING_LABEL" });
    const user = await open(truck(true));
    await scan(user, "LPN-C1");
    expect(
      (await screen.findAllByText(`LPN-C1 — ${P.errors.LOAD_SCAN_NEEDS_SHIPPING_LABEL}`))[0],
    ).toBeOnTheScreen();
    expect(screen.getByText(`${UI_LABELS.shipping.scan.rejectedTitle} (1)`)).toBeOnTheScreen();
  });

  it("an old label says both versions", async () => {
    http
      .onPost(SCANS)
      .reply(409, { success: false, errorCode: "LABEL_VOIDED", details: { currentVersion: 2 } });
    const user = await open(truck(false));
    await scan(user, `${C1}-V1`);
    expect(
      (await screen.findAllByText(`${C1}-V1 — ${P.errors.LABEL_VOIDED(1, 2)}`))[0],
    ).toBeOnTheScreen();
  });

  it("a reprinted parcel on the truck asks for the new label and blocks the handover", async () => {
    await open(truck(true, { needsRescan: true }));
    expect(await screen.findByText(P.load.needsRescan)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: D.actions.handover })).toBeDisabled();
    expect(
      screen.getByText(new RegExp(`Còn 1 thùng in lại nhãn chưa quét trên xe: ${C1}-V2`)),
    ).toBeOnTheScreen();
  });

  it("a rescanned parcel no longer blocks the handover", async () => {
    await open(truck(true));
    expect(await screen.findByRole("button", { name: D.actions.handover })).toBeEnabled();
    await waitFor(() => expect(screen.queryByText(P.load.needsRescan)).toBeNull());
  });

  it("an old-style label on the truck says it needs a reprint", async () => {
    await open(truck(true, { needsReprint: true }));
    expect(await screen.findByText(P.load.needsReprint)).toBeOnTheScreen();
  });
});
