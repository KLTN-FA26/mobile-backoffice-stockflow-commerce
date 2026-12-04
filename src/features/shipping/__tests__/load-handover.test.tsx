import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { FULFILLMENT_DISPATCH_PERMISSIONS, SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { HANDOVER_PACK_LABELS as H, MOBILE_ROUTES } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";

import { renderRoutes } from "@/test/render-route";

import { blockedOrder } from "../__fixtures__/ftl-load";
import { LOAD_ID, apiLoad } from "../__fixtures__/load";
import { PRINT_ID, documentPack } from "../__fixtures__/pack";
import { LoadHandoverScreen } from "../components/LoadHandoverScreen";

import type { Load } from "../types";

const HT = UI_LABELS.shipping.handover;
const http = new MockAdapter(api);
const STAFF = [
  SHIPMENT_PERMISSIONS.viewPage,
  SHIPMENT_PERMISSIONS.read,
  FULFILLMENT_DISPATCH_PERMISSIONS.update,
];
const HANDOVER = `/fulfillment/loads/${LOAD_ID}/handover`;
const writes = () => [...http.history.post, ...http.history.put, ...http.history.delete];

/** A booked vehicle with a current pack printed on the web, driver, plate and waybill known: nothing blocks. */
const ready = (patch: Partial<Load> = {}) =>
  apiLoad({
    status: "VEHICLE_BOOKED",
    loadingStartedAt: undefined,
    documentPack: documentPack(),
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
const DOCS = [
  "Phiếu xuất kho LD-F001/SO-1",
  "Biên bản bàn giao",
  "Biên bản giao nhận SO-1-S1",
  "Sơ đồ xếp xe",
];
const tickAll = async (user: Awaited<ReturnType<typeof open>>["user"]) => {
  for (const name of DOCS) await user.press(await screen.findByRole("checkbox", { name }));
};

beforeEach(() => {
  http.reset();
});

describe("handover tick screen (BE-2, XUAT4-TICK)", () => {
  it("lists one checkbox per document of the printed pack, with who printed it and when", async () => {
    await open();
    for (const name of DOCS)
      expect(await screen.findByRole("checkbox", { name })).toBeOnTheScreen();
    expect(
      screen.getByText(H.printedLine(formatDateTime("2026-12-04T03:00:00Z"), "Nhân viên kho")),
    ).toBeOnTheScreen();
  });

  it("is locked until every document is ticked, saying how many are left", async () => {
    const { user } = await open();
    expect(await screen.findByText(H.unticked(4))).toBeOnTheScreen();
    expect(submit()).toBeDisabled();
    await user.press(screen.getByRole("checkbox", { name: DOCS[0] }));
    expect(screen.getByText(H.unticked(3))).toBeOnTheScreen();
    expect(submit()).toBeDisabled();
    await tickAllRest(user);
    expect(submit()).toBeEnabled();
    expect(http.history.post).toHaveLength(0);
  });

  it("sends the version, the printId and the key of every document; no signer, signed flag or driver", async () => {
    http.onPost(HANDOVER).reply(200, ready({ status: "DISPATCHED" }));
    const { user } = await open();
    await tickAll(user);
    await user.press(submit());
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    const body = JSON.parse(String(http.history.post[0]?.data)) as Record<string, unknown>;
    expect(body).toMatchObject({ version: 4, printId: PRINT_ID });
    expect([...(body.confirmedDocuments as string[])].sort()).toEqual(
      [
        "DELIVERY_NOTE:shp-SO-1-S1",
        "ISSUE_VOUCHER:ord-SO-1-S1",
        "LOADING_SHEET",
        "MANIFEST",
      ].sort(),
    );
    for (const gone of ["carrierRepresentative", "signed", "signatureRef", "driverName"])
      expect(body).not.toHaveProperty(gone);
    expect(http.history.put).toHaveLength(0);
  });

  it("sends the optional note", async () => {
    http.onPost(HANDOVER).reply(200, ready({ status: "DISPATCHED" }));
    const { user } = await open();
    await user.type(await screen.findByLabelText(H.note), "Xe tới trễ");
    await tickAll(user);
    await user.press(submit());
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toMatchObject({ note: "Xe tới trễ" });
  });

  it("has no signing fields, no 'người ký là tài xế', no driver entry", async () => {
    await open();
    await screen.findByRole("checkbox", { name: DOCS[1] });
    expect(screen.queryByLabelText(HT.representative)).toBeNull();
    expect(screen.queryByLabelText(HT.driverName)).toBeNull();
    expect(screen.queryByRole("checkbox", { name: HT.signerIsDriver })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: HT.signedConfirm })).toBeNull();
  });

  it("names the lot the BE refused", async () => {
    http.onPost(HANDOVER).reply(409, {
      success: false,
      errorCode: "SHIPMENT_NOT_READY",
      message: "Lô chưa sẵn sàng",
      fieldErrors: [{ field: "shipmentCode", message: "SO-2-S1" }],
    });
    const { user } = await open();
    await tickAll(user);
    await user.press(submit());
    expect(await screen.findByText(/^Lô SO-2-S1: /)).toBeOnTheScreen();
  });

  it("a pack that changed meanwhile: one short line 'in lại trên web', never a toast", async () => {
    http.onPost(HANDOVER).reply(409, { success: false, errorCode: "LOAD_DOCUMENTS_OUTDATED" });
    const { user } = await open();
    await tickAll(user);
    await user.press(submit());
    expect((await screen.findAllByText(H.outdated))[0]).toBeOnTheScreen();
  });
});

describe("handover tick screen: locks (text only, no link, no print)", () => {
  it("no pack: 'In bộ chứng từ trên web trước', nothing to tick", async () => {
    await open(ready({ documentPack: null }));
    expect(await screen.findByText(H.notPrinted)).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(submit()).toBeDisabled();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button", { name: /in bộ|tải/i })).toBeNull();
  });

  it("pack out of date: 'Chuyến đã đổi — in lại trên web', nothing to tick, locked", async () => {
    await open(ready({ documentPack: documentPack({ current: false }) }));
    expect(await screen.findByText(H.outdated)).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(submit()).toBeDisabled();
  });

  // docs 09 BR-23: no handover without the carrier's waybill number
  it("locks the handover without a waybill (BR-23)", async () => {
    await open(ready({ waybillNo: undefined }));
    expect(await screen.findByText(H.missing.WAYBILL)).toBeOnTheScreen();
    expect(submit()).toBeDisabled();
  });

  // docs 09 BR-04: an order whose payment due before delivery is not collected cannot leave
  it("locks the handover while an order is not cleared to leave (BR-04)", async () => {
    await open(ready({ handoverWarnings: [blockedOrder()] }));
    expect(await screen.findByText(/^SO-2: /)).toBeOnTheScreen();
    expect(submit()).toBeDisabled();
  });

  it("opens from a booked vehicle; a planned one has nothing to hand over", async () => {
    await open(ready({ status: "PLANNED" }));
    expect(screen.queryByRole("button", { name: H.title })).toBeNull();
  });

  it("writes nothing before the confirm tap", async () => {
    const { user } = await open();
    await user.press(await screen.findByRole("checkbox", { name: DOCS[0] }));
    expect(writes()).toEqual([]);
  });
});

async function tickAllRest(user: Awaited<ReturnType<typeof open>>["user"]) {
  for (const name of DOCS.slice(1)) await user.press(screen.getByRole("checkbox", { name }));
}
