import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import * as Sharing from "expo-sharing";

import { UI_LABELS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { CARTON_PAIR_LABELS as P, MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { renderRoutes } from "@/test/render-route";

import {
  CARTON_CHECK_PATH,
  QUEUE_PATH,
  allLabeledSession,
  apiSession,
  checkedCarton,
  labeledCarton,
  startedSession,
} from "../__fixtures__/carton-check";
import { IDENTITIES } from "../__fixtures__/identities";
import { PICKER_ID, TASK_ID, WAREHOUSE_ID, pickedTask } from "../__fixtures__/task";
import { CartonCheckQueueScreen } from "../components/CartonCheckQueueScreen";
import { CartonCheckStationScreen } from "../components/CartonCheckStationScreen";

jest.mock("expo-file-system", () => {
  class MockFile {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = `file:///cache/${String(parts[parts.length - 1])}`;
    }
    create() {}
    async write() {}
  }
  return { File: MockFile, Paths: { cache: "file:///cache/" } };
});
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn(() => Promise.resolve()) }));

const C = UI_LABELS.cartonCheck;
const PDF = new Uint8Array([37, 80, 68, 70]).buffer;
const http = new MockAdapter(api);
const STAFF = [...IDENTITIES.warehouseStaff.permissions, WAREHOUSE_PERMISSIONS.read];
const OTHER = "8f2e1d3c-4b5a-4c6d-8e7f-9a8b7c6d5e4f";
const page = (items: object[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const queueRow = {
  taskId: TASK_ID,
  orderId: "o-1",
  orderNumber: "SO-77",
  status: "PENDING",
  cartonCount: 2,
  checkedCount: 0,
  labeledCount: 0,
  shipmentCount: 0,
};

function Station() {
  return <CartonCheckStationScreen id={TASK_ID} />;
}
async function openStation(
  session: object,
  me = PICKER_ID,
  permissions: readonly string[] = STAFF,
) {
  http.onGet(`${CARTON_CHECK_PATH}/packing-session`).reply(200, session);
  http.onGet(CARTON_CHECK_PATH).reply(200, pickedTask());
  await renderRoutes(
    { [`fulfillment/packing/${TASK_ID}`]: Station },
    permissions,
    `/fulfillment/packing/${TASK_ID}`,
    me,
  );
  await screen.findByRole("header", { name: C.stationTitle });
  return userEvent.setup();
}
const posts = () => http.history.post.map((r) => r.url);

beforeEach(() => {
  jest.mocked(Sharing.shareAsync).mockClear();
  http.reset();
  http
    .onGet("/warehouses")
    .reply(200, { items: [{ id: WAREHOUSE_ID, prefix: "HN", name: "Kho HN" }] });
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse(PICKER_ID, WAREHOUSE_ID);
});

describe("carton check queue", () => {
  const open = (url = "/fulfillment/packing") =>
    renderRoutes({ "fulfillment/packing/index": CartonCheckQueueScreen }, STAFF, url, PICKER_ID);

  it("lists the orders waiting, for the default warehouse", async () => {
    http.onGet(QUEUE_PATH).reply(200, page([queueRow]));
    await open();
    expect(await screen.findByText("SO-77")).toBeOnTheScreen();
    expect(screen.getByText(C.cartonsCell(0, 0, 2), { exact: false })).toBeOnTheScreen();
    expect(http.history.get.find((r) => r.url === QUEUE_PATH)?.params).toMatchObject({
      warehouseId: WAREHOUSE_ID,
    });
  });

  it("says the queue is empty, and nothing matches a status", async () => {
    http.onGet(QUEUE_PATH).reply(200, page([]));
    await open("/fulfillment/packing?status=IN_PROGRESS");
    expect(await screen.findByText(MOBILE_LABELS.noResultsTitle)).toBeOnTheScreen();
  });

  it("shows the load error with a retry", async () => {
    http.onGet(QUEUE_PATH).reply(500, { success: false, errorCode: "INTERNAL" });
    await open();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });
});

describe("carton check station", () => {
  // Docs 08: the picker who starts owns the session
  it("starts the check and prints the session's labels once (A1)", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/packing-start`).reply(200, startedSession());
    http.onPost(`${CARTON_CHECK_PATH}/carton-labels`).reply(200, startedSession());
    http.onPost(`${CARTON_CHECK_PATH}/shipping-labels`).reply(200, PDF, {});
    const user = await openStation(apiSession());
    await user.press(screen.getByRole("button", { name: C.action.start }));
    await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalledTimes(1));
    expect(posts()).toEqual([
      `${CARTON_CHECK_PATH}/packing-start`,
      `${CARTON_CHECK_PATH}/carton-labels`,
      `${CARTON_CHECK_PATH}/shipping-labels`,
    ]);
    expect(JSON.parse(String(http.history.post[2]?.data))).toEqual({
      lpns: ["LPN000001", "LPN000002"],
    });
  });

  it("starts the check of a held order without asking for labels", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/packing-start`)
      .reply(200, startedSession({ holdReason: "PAYMENT" }));
    const user = await openStation(apiSession({ holdReason: "PAYMENT" }));
    await user.press(screen.getByRole("button", { name: C.action.start }));
    await waitFor(() => expect(posts()).toEqual([`${CARTON_CHECK_PATH}/packing-start`]));
  });

  it("checks a carton in one step: LPN on top, then the shipping-label code below", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-checks`)
      .reply(200, startedSession({ cartons: [checkedCarton()] }));
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-label-scans`)
      .reply(200, startedSession({ cartons: [labeledCarton()] }));
    const user = await openStation(startedSession());
    expect(screen.getByLabelText(P.label.label)).toBeDisabled();
    await user.type(screen.getByLabelText(P.lpn.label), "LPN000001", { submitEditing: true });
    expect(await screen.findByText(P.lpnOk("LPN000001"))).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ lpn: "LPN000001" });
    await user.type(screen.getByLabelText(P.label.label), "SO-20261010-000431-C1-V1", {
      submitEditing: true,
    });
    expect(await screen.findByText(P.verified("LPN000001"))).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.post[1]?.data))).toEqual({
      lpn: "LPN000001",
      labelCode: "SO-20261010-000431-C1-V1",
    });
    expect(http.history.post[1]?.headers?.["Idempotency-Key"]).toBeTruthy();
    // Both fields are free again for the next carton
    expect(screen.getByLabelText(P.lpn.label)).toBeEnabled();
    expect(screen.getByLabelText(P.label.label)).toBeDisabled();
  });

  it("says a label of another carton right under the bottom field, and keeps the LPN", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-checks`)
      .reply(200, startedSession({ cartons: [checkedCarton()] }));
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-label-scans`)
      .reply(409, { success: false, errorCode: "LABEL_NOT_FOR_CARTON" });
    const user = await openStation(startedSession());
    await user.type(screen.getByLabelText(P.lpn.label), "LPN000001", { submitEditing: true });
    await screen.findByText(P.lpnOk("LPN000001"));
    await user.type(screen.getByLabelText(P.label.label), "SO-20261010-000431-C2-V1", {
      submitEditing: true,
    });
    expect(await screen.findByText(P.errors.LABEL_NOT_FOR_CARTON)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: P.rescanLpn })).toBeOnTheScreen();
  });

  it("says an old label with both versions, and an LPN in the label field", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-checks`)
      .reply(200, startedSession({ cartons: [checkedCarton()] }));
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-label-scans`)
      .replyOnce(409, {
        success: false,
        errorCode: "LABEL_VOIDED",
        details: { currentVersion: 2 },
      })
      .onPost(`${CARTON_CHECK_PATH}/carton-label-scans`)
      .replyOnce(409, { success: false, errorCode: "LPN_SCANNED_AS_LABEL" });
    const user = await openStation(startedSession());
    await user.type(screen.getByLabelText(P.lpn.label), "LPN000001", { submitEditing: true });
    await screen.findByText(P.lpnOk("LPN000001"));
    await user.type(screen.getByLabelText(P.label.label), "SO-20261010-000431-C1-V1", {
      submitEditing: true,
    });
    expect(await screen.findByText(P.errors.LABEL_VOIDED(1, 2))).toBeOnTheScreen();
    await user.type(screen.getByLabelText(P.label.label), "LPN000001", { submitEditing: true });
    expect(await screen.findByText(P.errors.LPN_SCANNED_AS_LABEL)).toBeOnTheScreen();
  });

  it("an LPN scanned in the top field that is a label says so there", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-checks`)
      .reply(409, { success: false, errorCode: "LABEL_SCANNED_AS_LPN" });
    const user = await openStation(startedSession());
    await user.type(screen.getByLabelText(P.lpn.label), "SO-20261010-000431-C1-V1", {
      submitEditing: true,
    });
    expect(await screen.findByText(P.errors.LABEL_SCANNED_AS_LPN)).toBeOnTheScreen();
    expect(screen.getByLabelText(P.label.label)).toBeDisabled();
  });

  it("prints the labels of cartons received later, in one box", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-labels`).reply(200, startedSession());
    http.onPost(`${CARTON_CHECK_PATH}/shipping-labels`).reply(200, PDF, {});
    const user = await openStation(startedSession({ labelsToPrint: 2 }));
    await user.press(screen.getByRole("button", { name: P.print.newLabels(2) }));
    await waitFor(() =>
      expect(posts()).toEqual([
        `${CARTON_CHECK_PATH}/carton-labels`,
        `${CARTON_CHECK_PATH}/shipping-labels`,
      ]),
    );
  });

  it("offers a retry of the PDF alone when it did not open", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-labels`).reply(200, startedSession());
    http
      .onPost(`${CARTON_CHECK_PATH}/shipping-labels`)
      .replyOnce(500, new TextEncoder().encode("{}").buffer)
      .onPost(`${CARTON_CHECK_PATH}/shipping-labels`)
      .reply(200, PDF, {});
    const user = await openStation(startedSession({ labelsToPrint: 2 }));
    await user.press(screen.getByRole("button", { name: P.print.newLabels(2) }));
    await user.press(await screen.findByRole("button", { name: P.print.retry }));
    await waitFor(() =>
      expect(posts().filter((url) => url?.endsWith("carton-labels"))).toHaveLength(1),
    );
    expect(posts().filter((url) => url?.endsWith("shipping-labels"))).toHaveLength(2);
  });

  it("removes a damaged carton with a note", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/cartons/LPN000001/removal`).reply(200, startedSession());
    const user = await openStation(startedSession({ cartons: [checkedCarton()] }));
    await user.press(screen.getByRole("button", { name: `${C.action.remove} LPN000001` }));
    await user.type(await screen.findByLabelText(C.remove.note), "Móp góc");
    await user.press(screen.getByRole("button", { name: C.remove.submit }));
    await waitFor(() =>
      expect(posts()).toEqual([`${CARTON_CHECK_PATH}/cartons/LPN000001/removal`]),
    );
    expect(JSON.parse(String(http.history.post[0]?.data))).toMatchObject({ note: "Móp góc" });
  });

  it("completes a fully labeled order and shows the shipment", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/packing-completion`)
      .reply(200, { ...pickedTask({ packStatus: "COMPLETED" }), shipments: [] });
    const user = await openStation(allLabeledSession());
    await user.press(screen.getByRole("button", { name: C.action.complete }));
    await user.press(await screen.findByRole("button", { name: C.complete.submitFull }));
    await waitFor(() => expect(posts()).toEqual([`${CARTON_CHECK_PATH}/packing-completion`]));
  });

  // WF4-K2: a held order still scans; labeling and completing wait for Sale
  it("a held order scans the LPN but cannot print or complete, with the reason", async () => {
    await openStation(
      startedSession({ holdReason: "PAYMENT", labelsToPrint: 2, cartons: [checkedCarton()] }),
    );
    expect(screen.getByRole("button", { name: C.action.complete })).toBeDisabled();
    expect(screen.queryByRole("button", { name: P.print.newLabels(2) })).toBeNull();
    expect(screen.getAllByText(P.held("Vấn đề thanh toán")).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(P.lpn.label)).toBeEnabled();
    expect(screen.getByLabelText(P.label.label)).toBeDisabled();
  });

  // Review: a state with no action says why (web noActionText)
  it("a completed session says it is done", async () => {
    await openStation({ ...allLabeledSession(), status: "COMPLETED" });
    expect(screen.getByText(C.notice.readOnlyDone)).toBeOnTheScreen();
  });

  it("says each carton's state and label code; an old-style label asks for a reprint", async () => {
    await openStation(
      startedSession({
        cartons: [
          labeledCarton(),
          checkedCarton({ packageNo: 2, lpn: "LPN000002" }),
          labeledCarton({
            packageNo: 3,
            lpn: "LPN000003",
            labelCode: "SO-20261010-000431-C3",
            labelVerified: false,
            labelVersion: 2,
            labelBarcode: "SO-20261010-000431-C3-V2",
          }),
          labeledCarton({
            packageNo: 4,
            lpn: "LPN000004",
            labelCode: "SO-20261010-000431-C4",
            labelVerified: false,
            needsReprint: true,
          }),
        ],
      }),
    );
    expect(screen.getByText(P.cartonStatus.VERIFIED)).toBeOnTheScreen();
    expect(screen.getByText(P.cartonStatus.CHECKED)).toBeOnTheScreen();
    expect(screen.getByText(P.cartonStatus.REPRINTED)).toBeOnTheScreen();
    expect(screen.getByText(P.cartonStatus.NEEDS_REPRINT)).toBeOnTheScreen();
    expect(screen.getByText(P.labelBarcode("SO-20261010-000431-C1-V1"))).toBeOnTheScreen();
  });

  it("reprints a label after a confirm, then opens the new sheet", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/cartons/LPN000001/label-reprint`)
      .reply(200, startedSession());
    http.onPost(`${CARTON_CHECK_PATH}/shipping-labels`).reply(200, PDF, {});
    const user = await openStation(startedSession({ cartons: [labeledCarton()] }));
    await user.press(screen.getByRole("button", { name: P.print.reprintAria("LPN000001") }));
    await user.press(await screen.findByRole("button", { name: C.reprint.submit }));
    await waitFor(() =>
      expect(posts()).toEqual([
        `${CARTON_CHECK_PATH}/cartons/LPN000001/label-reprint`,
        `${CARTON_CHECK_PATH}/shipping-labels`,
      ]),
    );
    expect(http.history.post[0]?.params).toMatchObject({ fromVersion: 1 });
    expect(JSON.parse(String(http.history.post[1]?.data))).toEqual({ lpns: ["LPN000001"] });
  });

  // Review / BR-11: the instalment due before delivery is said while checking
  it("warns of the payment due before handover", async () => {
    await openStation(startedSession({ paymentDue: { amount: 500000, currency: "VND" } }));
    expect(screen.getByText(C.notice.paymentTitle, { exact: false })).toBeOnTheScreen();
  });

  it("someone else's session is read only", async () => {
    await openStation(startedSession({ startedBy: OTHER, startedByName: "Lan" }));
    expect(screen.getByText(C.notice.takenTitle("Lan"))).toBeOnTheScreen();
    expect(screen.queryByLabelText(P.lpn.label)).toBeNull();
  });

  it("a reader only sees", async () => {
    await openStation(startedSession(), PICKER_ID, [...IDENTITIES.qcStaff.permissions]);
    expect(screen.getByText(C.notice.viewOnly)).toBeOnTheScreen();
    expect(screen.queryByLabelText(P.lpn.label)).toBeNull();
    expect(screen.queryByRole("button", { name: C.action.complete })).toBeNull();
  });
});
