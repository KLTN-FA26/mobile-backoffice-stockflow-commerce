import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  FULFILLMENT_DISPATCH_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  SHIPPING_ERROR_MESSAGES,
  SHIPPING_FIELD_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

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

  // Mobile has no waybill card or field: the lock line says it is entered on the web
  it("says the waybill is entered on the web, not on a card mobile does not have", async () => {
    await open(ready({ waybillNo: undefined }));
    expect(
      await screen.findByText("Chuyến chưa có mã vận đơn — nhập mã vận đơn trên web trước khi ký."),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/thẻ Mã vận đơn/)).toBeNull();
  });

  it("does not ask for a driver the load already has", async () => {
    await open();
    await screen.findByLabelText(H.representative);
    expect(screen.queryByLabelText(H.driverName)).toBeNull();
  });
});

describe("driver at signing (WF4-DRIVER, docs 09 §4.2 step 8)", () => {
  const DRIVER = `/fulfillment/loads/${LOAD_ID}/driver`;
  const noDriver = () => ready({ driverName: undefined });
  const sign = async (user: Awaited<ReturnType<typeof open>>["user"]) => {
    await user.press(screen.getByRole("checkbox", { name: H.signedConfirm }));
    await user.press(submit());
  };

  it("does not lock the button for a missing driver: the name is typed in the form", async () => {
    await open(noDriver());
    expect(await screen.findByLabelText(H.driverName)).toBeOnTheScreen();
    expect(screen.getByText(H.driverNameHint)).toBeOnTheScreen();
    expect(screen.queryByText(/nhập tài xế trên web/)).toBeNull();
    expect(submit()).toBeEnabled();
  });

  it("must have the driver name before signing", async () => {
    const { user } = await open(noDriver());
    await user.type(await screen.findByLabelText(H.representative), "Nguyễn Văn Ký");
    await sign(user);
    expect(await screen.findByText(SHIPPING_FIELD_MESSAGES.driverNameRequired)).toBeOnTheScreen();
    expect(http.history.put).toHaveLength(0);
    expect(http.history.post).toHaveLength(0);
  });

  it("saves the driver first, then signs with the new version and without the driver name", async () => {
    http.onPut(DRIVER).reply(200, ready({ driverName: "Trần Tài Xế", version: 5 }));
    http.onPost(HANDOVER).reply(200, ready({ status: "DISPATCHED", version: 6 }));
    const { user } = await open(noDriver());
    await user.type(await screen.findByLabelText(H.driverName), "Trần Tài Xế");
    await user.type(screen.getByLabelText(H.representative), "Nguyễn Văn Ký");
    await sign(user);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.put[0]?.data))).toEqual({ driverName: "Trần Tài Xế" });
    const body = JSON.parse(String(http.history.post[0]?.data)) as Record<string, unknown>;
    expect(body).toMatchObject({
      version: 5,
      carrierRepresentative: "Nguyễn Văn Ký",
      signed: true,
    });
    expect(body).not.toHaveProperty("driverName");
  });

  it("does not sign when the driver cannot be saved, and shows why", async () => {
    http.onPut(DRIVER).reply(409, {
      success: false,
      errorCode: "INVALID_LOAD_TRANSITION",
      message: "x",
    });
    const { user } = await open(noDriver());
    await user.type(await screen.findByLabelText(H.driverName), "Trần Tài Xế");
    await user.type(screen.getByLabelText(H.representative), "Nguyễn Văn Ký");
    await sign(user);
    expect(
      await screen.findByText(SHIPPING_ERROR_MESSAGES.INVALID_LOAD_TRANSITION),
    ).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("ticking 'Người ký là tài xế' copies the load's driver to the signer, editable, cleared on untick", async () => {
    const { user } = await open();
    const signer = await screen.findByLabelText(H.representative);
    expect(signer.props.value).toBe("");
    await user.press(screen.getByRole("checkbox", { name: H.signerIsDriver }));
    await waitFor(() =>
      expect(screen.getByLabelText(H.representative).props.value).toBe("Lê Văn Xế"),
    );
    await user.press(screen.getByRole("checkbox", { name: H.signerIsDriver }));
    await waitFor(() => expect(screen.getByLabelText(H.representative).props.value).toBe(""));
  });

  it("the signer follows the typed driver while ticked, until the user edits it", async () => {
    const { user } = await open(noDriver());
    await user.type(await screen.findByLabelText(H.driverName), "Trần");
    await user.press(screen.getByRole("checkbox", { name: H.signerIsDriver }));
    await waitFor(() => expect(screen.getByLabelText(H.representative).props.value).toBe("Trần"));
    await user.type(screen.getByLabelText(H.driverName), " Tài");
    await waitFor(() =>
      expect(screen.getByLabelText(H.representative).props.value).toBe("Trần Tài"),
    );
    await user.type(screen.getByLabelText(H.representative), " Xế");
    await user.type(screen.getByLabelText(H.driverName), " X");
    expect(screen.getByLabelText(H.representative).props.value).toBe("Trần Tài Xế");
  });

  it("signing as the driver sends the driver's name as the carrier representative", async () => {
    http.onPost(HANDOVER).reply(200, ready({ status: "DISPATCHED" }));
    const { user } = await open();
    await user.press(await screen.findByRole("checkbox", { name: H.signerIsDriver }));
    await sign(user);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toMatchObject({
      carrierRepresentative: "Lê Văn Xế",
    });
  });
});
