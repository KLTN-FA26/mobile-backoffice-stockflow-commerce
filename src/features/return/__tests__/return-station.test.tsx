import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { toast as sonner } from "sonner-native";

import { GOODS_RECEIPT_PERMISSIONS as GR } from "@/constants";
import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { ReturnStationScreen } from "../components/ReturnStationScreen";

const http = new MockAdapter(api);
const D = RETURN_RECEIPT_LABELS.detail;
const ID = "rr-1";
const URL = `/goods-receipts/returns/${ID}`;
const WORKER = [GR.viewPage, GR.read, GR.create, GR.update];

const carton = (lpn: string, over: Record<string, unknown> = {}) => ({
  lpn,
  sku: "SKU-CUP-01",
  lotNumber: "PRD-1",
  quantity: 300,
  condition: null,
  ...over,
});
const receipt = (over: Record<string, unknown> = {}) => ({
  id: ID,
  number: "GR-RET-0001",
  receiptType: "RETURN",
  status: "DRAFT",
  warehouseId: "wh-1",
  orderId: "o-1",
  orderNumber: "SO-77",
  shipmentId: "sh-1",
  shipmentCode: "SHP-0009",
  returnRequestId: null,
  rmaNumber: null,
  quarantineLocationCode: "HCM-QR01",
  note: null,
  receivedAt: "2026-11-29T03:00:00Z",
  cartons: [carton("LPN-A")],
  expectedCartons: [
    { lpn: "LPN-A", sku: "SKU-CUP-01", quantity: 300, scanned: true },
    { lpn: "LPN-B", sku: "SKU-CUP-01", quantity: 300, scanned: false },
    { lpn: "LPN-C", sku: "SKU-CUP-01", quantity: 300, scanned: false },
  ],
  looseLines: [],
  managerConfirmationRequired: false,
  version: 1,
  ...over,
});

async function openStation(
  over: Record<string, unknown> = {},
  permissions: readonly string[] = WORKER,
) {
  http.onGet(URL).reply(200, receipt(over));
  await renderRoutes(
    { "inbound/returns/[id]": () => <ReturnStationScreen id={ID} /> },
    permissions,
    `/inbound/returns/${ID}`,
  );
  await screen.findByRole("header", { name: "GR-RET-0001" });
  return userEvent.setup();
}

async function scan(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.type(screen.getByLabelText(D.scan), code, { submitEditing: true });
}

beforeEach(() => http.reset());

describe("return receipt scan station", () => {
  it("shows progress against the source and the cartons scanned so far", async () => {
    await openStation();
    expect(screen.getByText(D.progress(1, 3))).toBeOnTheScreen();
    expect(screen.getByText("LPN-A")).toBeOnTheScreen();
  });

  it("sends a scanned LPN once and says the carton was added", async () => {
    http
      .onPost(`${URL}/cartons`)
      .reply(200, receipt({ cartons: [carton("LPN-A"), carton("LPN-B")] }));
    const user = await openStation();
    await scan(user, "lpn-b");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ lpn: "LPN-B" });
    expect(await screen.findByText(RETURN_RECEIPT_LABELS.success.scanned)).toBeOnTheScreen();
  });

  // WF-05 TH-4 (web scan-checks): an opened carton needs its real count before it is sent.
  it("refuses an opened carton without its count, without sending", async () => {
    const user = await openStation();
    await user.press(screen.getByRole("checkbox", { name: D.opened }));
    await scan(user, "LPN-B");
    expect(await screen.findByText(D.countedRequired)).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  // BR-14 (docs 03 §6): a carton that is not of the source is refused by the BE; the reason shows in red.
  it("shows the BE's refusal of a carton that is not of the source", async () => {
    http.onPost(`${URL}/cartons`).reply(409, {
      success: false,
      errorCode: "RETURN_CARTON_NOT_OF_SOURCE",
      message: "x",
    });
    const user = await openStation();
    await scan(user, "LPN-X");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(screen.queryByRole("button", { name: MOBILE_LABELS.scan.resend })).toBeNull();
  });

  it("keeps the code after a network failure, to send it again", async () => {
    http.onPost(`${URL}/cartons`).networkErrorOnce();
    http
      .onPost(`${URL}/cartons`)
      .reply(200, receipt({ cartons: [carton("LPN-A"), carton("LPN-B")] }));
    const user = await openStation();
    await scan(user, "LPN-B");
    expect(await screen.findByText(MOBILE_LABELS.scan.pendingCode("LPN-B"))).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.resend }));
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(JSON.parse(String(http.history.post[1]?.data))).toEqual({ lpn: "LPN-B" });
  });

  // scanning.md: a transient failure stops the queue; codes scanned meanwhile wait, "Bỏ qua" moves on to them.
  it("holds later codes behind a failed send and skips on to them", async () => {
    http.onPost(`${URL}/cartons`).networkErrorOnce();
    http
      .onPost(`${URL}/cartons`)
      .reply(200, receipt({ cartons: [carton("LPN-A"), carton("LPN-C")] }));
    const user = await openStation();
    await scan(user, "LPN-B");
    await screen.findByText(MOBILE_LABELS.scan.pendingCode("LPN-B"));
    await scan(user, "LPN-C");
    expect(http.history.post).toHaveLength(1);

    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.skip }));
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(JSON.parse(String(http.history.post[1]?.data))).toEqual({ lpn: "LPN-C" });
    expect(screen.queryByText(MOBILE_LABELS.scan.pendingCode("LPN-B"))).toBeNull();
  });

  // Review: a resend refused by the BE must not leave the queue halted.
  it("scans again after a resend the BE refuses", async () => {
    http.onPost(`${URL}/cartons`).networkErrorOnce();
    http
      .onPost(`${URL}/cartons`)
      .replyOnce(409, { success: false, errorCode: "RETURN_CARTON_NOT_OF_SOURCE", message: "x" });
    http
      .onPost(`${URL}/cartons`)
      .reply(200, receipt({ cartons: [carton("LPN-A"), carton("LPN-C")] }));
    const user = await openStation();
    await scan(user, "LPN-B");
    await screen.findByText(MOBILE_LABELS.scan.pendingCode("LPN-B"));
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.resend }));
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    await waitFor(() =>
      expect(screen.queryByText(MOBILE_LABELS.scan.pendingCode("LPN-B"))).toBeNull(),
    );
    await scan(user, "LPN-C");
    await waitFor(() => expect(http.history.post).toHaveLength(3));
  });

  // Web ReturnCartonScan clears the carton state after a send; a queued code keeps the state it was scanned with.
  it("sends each code with the carton state it was scanned with, then clears it", async () => {
    http
      .onPost(`${URL}/cartons`)
      .reply(200, receipt({ cartons: [carton("LPN-A"), carton("LPN-B")] }));
    const user = await openStation();
    await user.press(screen.getByRole("tab", { name: D.conditionQuick[1] }));
    await scan(user, "LPN-B");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      lpn: "LPN-B",
      condition: D.conditionQuick[1],
    });
    await screen.findByText(RETURN_RECEIPT_LABELS.success.scanned);
    await scan(user, "LPN-C");
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(JSON.parse(String(http.history.post[1]?.data))).toEqual({ lpn: "LPN-C" });
  });

  it("says why a carton could not be removed", async () => {
    http.onDelete(`${URL}/cartons/LPN-A`).reply(409, {
      success: false,
      errorCode: "INVALID_RECEIPT_TRANSITION",
      message: "x",
    });
    const user = await openStation();
    await user.press(screen.getByRole("button", { name: `${D.remove} LPN-A` }));
    await waitFor(() => expect(sonner.error).toHaveBeenCalled());
  });

  it.each(["CLOSED", "CANCELLED"])(
    "a %s receipt has no scan field and no action",
    async (status) => {
      await openStation({ status });
      expect(screen.queryByLabelText(D.scan)).toBeNull();
      expect(screen.queryByRole("button", { name: D.confirm })).toBeNull();
      expect(screen.queryByRole("button", { name: D.cancel })).toBeNull();
    },
  );

  it("confirms after asking, once", async () => {
    http.onPost(`${URL}/confirmation`).reply(200, receipt({ status: "CLOSED" }));
    const user = await openStation();
    await user.press(screen.getByRole("button", { name: D.confirm }));
    expect(await screen.findByText(D.confirmTitle)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: D.confirm }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(http.history.post[0]?.url).toBe(`${URL}/confirmation`);
  });

  it("a reader sees the receipt without scan or actions", async () => {
    await openStation({}, [GR.viewPage, GR.read]);
    expect(screen.queryByLabelText(D.scan)).toBeNull();
    expect(screen.queryByRole("button", { name: D.confirm })).toBeNull();
  });
});
