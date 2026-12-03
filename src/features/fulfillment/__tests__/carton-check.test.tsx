import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router } from "expo-router";

import { UI_LABELS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { CARTON_PAIR_LABELS as P, MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { publishScan, subscribeScanFeedback } from "@/components/mobile/scan/scan-bus";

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

const C = UI_LABELS.cartonCheck;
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
const second = () => apiSession().cartons[1];
/** The session as the BE answers a scan: both cartons of the order, the first as given. */
const withFirst = (first: ReturnType<typeof checkedCarton>, extra: object = {}) =>
  startedSession({ cartons: [first, ...(second() ? [second()] : [])], ...extra });
const posts = () => http.history.post.map((r) => r.url);
const scanTyped = (user: Awaited<ReturnType<typeof openStation>>, code: string) =>
  user.type(screen.getByLabelText(P.field.label), code, { submitEditing: true });

beforeEach(() => {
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
  it("starts the check of a pending order (no label is issued or printed here)", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/packing-start`).reply(200, startedSession());
    const user = await openStation(apiSession());
    await user.press(screen.getByRole("button", { name: C.action.start }));
    await waitFor(() => expect(posts()).toEqual([`${CARTON_CHECK_PATH}/packing-start`]));
  });

  it("checks a carton with one input: the LPN, then the label code, checked against that LPN", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-checks`).reply(200, withFirst(checkedCarton()));
    http.onPost(`${CARTON_CHECK_PATH}/carton-label-scans`).reply(200, withFirst(labeledCarton()));
    const user = await openStation(startedSession());
    await scanTyped(user, "LPN000001");
    expect(await screen.findByText(P.lpnOk("LPN000001"))).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ lpn: "LPN000001" });
    await scanTyped(user, "SO-20261010-000431-C1-V1");
    expect(await screen.findByText(P.verified("LPN000001"))).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.post[1]?.data))).toEqual({
      lpn: "LPN000001",
      labelCode: "SO-20261010-000431-C1-V1",
    });
    expect(http.history.post[1]?.headers?.["Idempotency-Key"]).toBeTruthy();
    expect(screen.getByLabelText(P.field.label)).toBeEnabled();
  });

  it("says a label of another carton under the field (the BE judges), and keeps the current carton", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-checks`).reply(200, withFirst(checkedCarton()));
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-label-scans`)
      .reply(409, { success: false, errorCode: "LABEL_NOT_FOR_CARTON" });
    const user = await openStation(startedSession());
    await scanTyped(user, "LPN000001");
    await screen.findByText(P.lpnOk("LPN000001"));
    await scanTyped(user, "SO-20261010-000431-C2-V1");
    expect(await screen.findByText(P.errors.LABEL_NOT_FOR_CARTON)).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.post[1]?.data))).toMatchObject({ lpn: "LPN000001" });
    expect(screen.getByRole("button", { name: P.rescanLpn })).toBeOnTheScreen();
  });

  it("says an old label with both versions, from the BE", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-checks`).reply(200, withFirst(checkedCarton()));
    http.onPost(`${CARTON_CHECK_PATH}/carton-label-scans`).reply(409, {
      success: false,
      errorCode: "LABEL_VOIDED",
      details: { currentVersion: 2 },
    });
    const user = await openStation(startedSession());
    await scanTyped(user, "LPN000001");
    await screen.findByText(P.lpnOk("LPN000001"));
    await scanTyped(user, "SO-20261010-000431-C1-V1");
    expect(await screen.findByText(P.errors.LABEL_VOIDED(1, 2))).toBeOnTheScreen();
  });

  it("an LPN of no carton of this order is still sent: the BE answers and tells the manager, its sentence shows", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-checks`)
      .reply(409, { success: false, errorCode: "CARTON_NOT_IN_TASK" });
    const user = await openStation(startedSession());
    await scanTyped(user, "LPN999999");
    expect(await screen.findByText(P.errors.CARTON_NOT_IN_TASK)).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ lpn: "LPN999999" });
    // It never becomes the current carton: a label still says to scan an LPN first
    await scanTyped(user, "SO-20261010-000431-C1-V1");
    expect(await screen.findByText(P.needLpn)).toBeOnTheScreen();
    expect(posts()).toEqual([`${CARTON_CHECK_PATH}/carton-checks`]);
  });

  it("a code that is neither LPN-shaped nor a label of this session is refused on the spot, nothing sent", async () => {
    const user = await openStation(startedSession());
    await scanTyped(user, "8934567890123");
    expect(await screen.findByText(P.unknown)).toBeOnTheScreen();
    await scanTyped(user, "SO-20261010-000999-C1-V1");
    expect(await screen.findByText(P.unknown)).toBeOnTheScreen();
    expect(posts()).toEqual([]);
  });

  it("a label scanned before any LPN says so under the field and is not sent", async () => {
    const user = await openStation(startedSession());
    await scanTyped(user, "SO-20261010-000431-C1-V1");
    expect(await screen.findByText(P.needLpn)).toBeOnTheScreen();
    expect(posts()).toEqual([]);
  });

  it("another LPN switches the carton: the next label is checked against it", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-checks`).reply(
      200,
      startedSession({
        cartons: [
          checkedCarton(),
          { ...checkedCarton(), ...second(), status: "CHECKED", checkedAt: "2026-10-10T03:00:00Z" },
        ],
      }),
    );
    http.onPost(`${CARTON_CHECK_PATH}/carton-label-scans`).reply(200, startedSession());
    const user = await openStation(startedSession());
    await scanTyped(user, "LPN000001");
    await screen.findByText(P.lpnOk("LPN000001"));
    await scanTyped(user, "LPN000002");
    expect(await screen.findByText(P.lpnOk("LPN000002"))).toBeOnTheScreen();
    await scanTyped(user, "SO-20261010-000431-C2-V1");
    await waitFor(() => expect(posts()).toHaveLength(3));
    expect(JSON.parse(String(http.history.post[2]?.data))).toMatchObject({ lpn: "LPN000002" });
  });

  it("the LPN of a carton already checked is a quiet success: nothing sent, no red", async () => {
    const user = await openStation(withFirst(labeledCarton()));
    await scanTyped(user, "LPN000001");
    expect(await screen.findByText(P.lpnDone("LPN000001"))).toBeOnTheScreen();
    expect(posts()).toEqual([]);
  });

  it("the same label scanned again after a pass is a quiet success, not 'scan an LPN first'", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-checks`).reply(200, withFirst(checkedCarton()));
    http.onPost(`${CARTON_CHECK_PATH}/carton-label-scans`).reply(200, withFirst(labeledCarton()));
    const user = await openStation(startedSession());
    await scanTyped(user, "LPN000001");
    await scanTyped(user, "SO-20261010-000431-C1-V1");
    await screen.findByText(P.verified("LPN000001"));
    await scanTyped(user, "SO-20261010-000431-C1-V1");
    expect(await screen.findByText(P.alreadyDone)).toBeOnTheScreen();
    expect(screen.queryByText(P.needLpn)).toBeNull();
  });

  it("works from the continuous camera: an LPN and its label in quick succession, answers over the camera", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-checks`).reply(200, withFirst(checkedCarton()));
    http.onPost(`${CARTON_CHECK_PATH}/carton-label-scans`).reply(200, withFirst(labeledCarton()));
    const user = await openStation(startedSession());
    // The route push is stubbed: the real camera screen covers the station, which stays mounted under it
    const push = jest.spyOn(router, "push").mockImplementation(() => undefined);
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.openCamera }));
    const target = push.mock.calls[0]?.[0];
    const params = typeof target === "object" ? target.params : undefined;
    const requestId = String(params?.requestId);
    expect(params?.mode).toBe("continuous");
    push.mockRestore();
    const over: string[] = [];
    subscribeScanFeedback(requestId, (feedback) => over.push(feedback.message));
    await act(async () => {
      publishScan(requestId, "LPN000001");
      publishScan(requestId, "LPN000001");
      publishScan(requestId, "SO-20261010-000431-C1-V1");
    });
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(posts()).toEqual([
      `${CARTON_CHECK_PATH}/carton-checks`,
      `${CARTON_CHECK_PATH}/carton-label-scans`,
    ]);
    // A mocked reply is instant, so the LPN answer may be replaced before it is drawn: the last answer is the label's
    await waitFor(() => expect(over.at(-1)).toBe(P.verified("LPN000001")));
  });

  it("retries a lost LPN scan silently 4 times, then says to scan again right under the field", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-checks`).reply(503, { success: false });
    const user = await openStation(startedSession());
    jest.useFakeTimers();
    try {
      await scanTyped(user, "LPN000001");
      expect(screen.queryByText(P.notSent)).toBeNull();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(15_000);
      });
      expect(screen.getByText(P.notSent)).toBeOnTheScreen();
      expect(posts()).toHaveLength(5);
    } finally {
      jest.useRealTimers();
    }
  });

  it("a lost label send is retried with the same Idempotency-Key", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-checks`).reply(200, withFirst(checkedCarton()));
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-label-scans`)
      .replyOnce(503, { success: false })
      .onPost(`${CARTON_CHECK_PATH}/carton-label-scans`)
      .reply(200, withFirst(labeledCarton()));
    const user = await openStation(startedSession());
    await scanTyped(user, "LPN000001");
    await screen.findByText(P.lpnOk("LPN000001"));
    jest.useFakeTimers();
    try {
      await scanTyped(user, "SO-20261010-000431-C1-V1");
      await act(async () => {
        await jest.advanceTimersByTimeAsync(2_000);
      });
      expect(screen.getByText(P.verified("LPN000001"))).toBeOnTheScreen();
      const [first, second] = http.history.post.slice(1);
      expect(first?.headers?.["Idempotency-Key"]).toBeTruthy();
      expect(second?.headers?.["Idempotency-Key"]).toBe(first?.headers?.["Idempotency-Key"]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("start: a refusal is one short sentence next to the action, never a toast", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/packing-start`).reply(409, {
      success: false,
      errorCode: "PACKING_NOT_READY",
    });
    const user = await openStation(apiSession());
    await user.press(screen.getByRole("button", { name: C.action.start }));
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(posts()).toHaveLength(1);
  });

  it("start: a lost send is retried silently, then says to press start again", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/packing-start`).reply(503, { success: false });
    const user = await openStation(apiSession());
    jest.useFakeTimers();
    try {
      await user.press(screen.getByRole("button", { name: C.action.start }));
      await act(async () => {
        await jest.advanceTimersByTimeAsync(15_000);
      });
      expect(screen.getByText(P.startNotSent)).toBeOnTheScreen();
      expect(posts()).toHaveLength(5);
    } finally {
      jest.useRealTimers();
    }
  });

  it("removes a damaged carton with a note", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/cartons/LPN000001/removal`).reply(200, startedSession());
    const user = await openStation(withFirst(checkedCarton()));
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

  // One-step check: the completion box (now the web's own words) speaks of "đã kiểm", never the old "dán nhãn"
  it("the completion box uses the one-step wording, not the old labelling flow", async () => {
    const user = await openStation(allLabeledSession());
    await user.press(screen.getByRole("button", { name: C.action.complete }));
    expect(await screen.findByText(C.complete.description)).toBeOnTheScreen();
    expect(screen.getByText(C.complete.modeFullHint)).toBeOnTheScreen();
    expect(C.complete.description).toContain("đã kiểm");
    expect(screen.queryByText(/dán nhãn/i)).toBeNull();
  });

  it("the station title and the queue row say 'Kiểm thùng' and 'đã kiểm', not the old labelling words", async () => {
    await openStation(allLabeledSession());
    expect(screen.getByRole("header", { name: "Kiểm thùng" })).toBeOnTheScreen();
    expect(screen.queryByText(/dán nhãn/i)).toBeNull();
    expect(C.cartonsCell(1, 1, 2)).toBe("1/2 đã quét · 1 đã kiểm");
  });

  it("names the missing units as checked and says what to scan when nothing is ready", async () => {
    const complete = startedSession({
      lines: apiSession().lines.map((line, index) => ({
        ...line,
        labeledUnits: index === 0 ? 10 : 0,
        missingUnits: index === 0 ? 0 : 10,
      })),
      cartons: [labeledCarton()],
    });
    const user = await openStation(complete);
    await user.press(screen.getByRole("button", { name: C.action.complete }));
    expect(await screen.findByText("MUG-WHT-11: 0/10 cái đã kiểm")).toBeOnTheScreen();
    expect(screen.getByText(C.complete.modePartialHint)).toBeOnTheScreen();
  });

  it("with no carton checked yet, says to scan the LPN and the shipping label", async () => {
    const user = await openStation(startedSession({ cartons: [] }));
    await user.press(screen.getByRole("button", { name: C.action.complete }));
    expect(await screen.findByText(C.complete.nothingDescription)).toBeOnTheScreen();
    expect(C.complete.nothingDescription).toBe(
      "Kiểm xong ít nhất một thùng (quét LPN và nhãn vận chuyển) để có gì mà giao.",
    );
  });

  // WF4-K2: a held order still scans; labeling and completing wait for Sale
  it("a held order scans the LPN but a label is not sent and completing waits, with the reason", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-checks`)
      .reply(200, withFirst(checkedCarton(), { holdReason: "PAYMENT" }));
    const user = await openStation(startedSession({ holdReason: "PAYMENT" }));
    expect(screen.getByRole("button", { name: C.action.complete })).toBeDisabled();
    expect(screen.getAllByText(P.held("Vấn đề thanh toán")).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(P.field.label)).toBeEnabled();
    await scanTyped(user, "LPN000001");
    await screen.findByText(P.lpnOk("LPN000001"));
    await scanTyped(user, "SO-20261010-000431-C1-V1");
    expect(await screen.findAllByText(P.held("Vấn đề thanh toán"))).not.toHaveLength(0);
    expect(posts()).toEqual([`${CARTON_CHECK_PATH}/carton-checks`]);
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

  // Review / BR-11: the instalment due before delivery is said while checking
  it("warns of the payment due before handover", async () => {
    await openStation(startedSession({ paymentDue: { amount: 500000, currency: "VND" } }));
    expect(screen.getByText(C.notice.paymentTitle, { exact: false })).toBeOnTheScreen();
  });

  it("someone else's session is read only", async () => {
    await openStation(startedSession({ startedBy: OTHER, startedByName: "Lan" }));
    expect(screen.getByText(C.notice.takenTitle("Lan"))).toBeOnTheScreen();
    expect(screen.queryByLabelText(P.field.label)).toBeNull();
  });

  it("a reader only sees", async () => {
    await openStation(startedSession(), PICKER_ID, [...IDENTITIES.qcStaff.permissions]);
    expect(screen.getByText(C.notice.viewOnly)).toBeOnTheScreen();
    expect(screen.queryByLabelText(P.field.label)).toBeNull();
    expect(screen.queryByRole("button", { name: C.action.complete })).toBeNull();
  });
});
