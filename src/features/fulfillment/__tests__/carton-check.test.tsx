import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router } from "expo-router";

import { UI_LABELS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { CARTON_PRINT_LABELS as P, MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { useAppStore } from "@/lib/store/use-app-store";

import { publishScan, subscribeScanFeedback } from "@/components/mobile/scan/scan-bus";

import { renderRoutes } from "@/test/render-route";

import {
  CARTON_CHECK_PATH,
  QUEUE_PATH,
  apiCarton,
  apiSession,
  checkedCarton,
  labeledCarton,
  printedCarton,
  startedSession,
} from "../__fixtures__/carton-check";
import { IDENTITIES } from "../__fixtures__/identities";
import { printedSession } from "../__fixtures__/printed-session";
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
/** A session of both cartons of the order, the first as given. */
const withFirst = (first: ReturnType<typeof checkedCarton>, extra: object = {}) =>
  startedSession({ cartons: [first, ...(second() ? [second()] : [])], ...extra });
const posts = () => http.history.post.map((r) => r.url);
const writes = () => [...http.history.post, ...http.history.put, ...http.history.delete];
const scanTyped = (user: Awaited<ReturnType<typeof openStation>>, code: string) =>
  user.type(screen.getByLabelText(P.tryScan.label), code, { submitEditing: true });
const PREVIEW = `${CARTON_CHECK_PATH}/scan-preview`;
const completeButton = () => screen.getByRole("button", { name: P.complete.action });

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
    expect(screen.getByText(C.cartonsCell(0, 2), { exact: false })).toBeOnTheScreen();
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

  describe("Thử quét (BE-1: reads, writes nothing)", () => {
    it("asks the BE what a typed label is and says it in one green line; nothing is written", async () => {
      http.onGet(PREVIEW).reply(200, {
        kind: "LABEL",
        code: "SO-20261010-000431-C1-V2",
        scannedVersion: 2,
        currentVersion: 2,
        current: true,
        orderNumber: "SO-20261010-000431",
        packageNo: 1,
        cartonStatus: "TO_CHECK",
        inThisContext: true,
      });
      const user = await openStation(startedSession());
      await scanTyped(user, "SO-20261010-000431-C1-V2");
      expect(
        await screen.findByText("Nhãn C1-V2 · đơn SO-20261010-000431 · mới nhất"),
      ).toBeOnTheScreen();
      expect(http.history.get.find((r) => r.url === PREVIEW)?.params).toEqual({
        code: "SO-20261010-000431-C1-V2",
      });
      expect(writes()).toEqual([]);
    });

    it("says an LPN of this session, an old label, a carton of another order, removed and unknown", async () => {
      const answers: Record<string, object> = {
        LPN000001: {
          kind: "LPN",
          packageNo: 1,
          orderNumber: "SO-1",
          cartonStatus: "TO_CHECK",
          inThisContext: true,
        },
        OLD: {
          kind: "LABEL",
          scannedVersion: 1,
          currentVersion: 2,
          current: false,
          packageNo: 3,
          orderNumber: "SO-1",
          inThisContext: true,
        },
        OTHER: { kind: "LPN", packageNo: 2, orderNumber: "SO-9", inThisContext: false },
        GONE: { kind: "LPN", packageNo: 4, cartonStatus: "REMOVED", inThisContext: true },
        NOPE: { kind: "UNKNOWN" },
      };
      http.onGet(PREVIEW).reply((config) => [200, answers[String(config.params?.code)]]);
      const user = await openStation(startedSession());
      await scanTyped(user, "LPN000001");
      expect(await screen.findByText("LPN · thùng C1 · đơn SO-1 · phiên này")).toBeOnTheScreen();
      await scanTyped(user, "OLD");
      expect(
        await screen.findByText("Nhãn cũ v1 · thùng C3 · đơn SO-1 · mới nhất v2"),
      ).toBeOnTheScreen();
      await scanTyped(user, "OTHER");
      expect(
        await screen.findByText(`LPN · thùng C2 · đơn SO-9 · ${P.tryScan.notInSession}`),
      ).toBeOnTheScreen();
      await scanTyped(user, "GONE");
      expect(
        await screen.findByText(`LPN · thùng C4 · phiên này · ${P.tryScan.removed}`),
      ).toBeOnTheScreen();
      await scanTyped(user, "NOPE");
      expect(await screen.findByText(P.tryScan.unknown)).toBeOnTheScreen();
      expect(writes()).toEqual([]);
    });

    it("a lost send says to scan again (no retry key to keep: nothing is written)", async () => {
      http.onGet(PREVIEW).reply(503, { success: false });
      const user = await openStation(startedSession());
      await scanTyped(user, "LPN000001");
      expect(await screen.findByText(P.tryScan.notSent)).toBeOnTheScreen();
      expect(writes()).toEqual([]);
    });

    it("works from the continuous camera: each code answers over the camera, a code held in view counts once", async () => {
      http.onGet(PREVIEW).reply(200, { kind: "UNKNOWN" });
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
      });
      await waitFor(() => expect(over.at(-1)).toBe(P.tryScan.unknown));
      expect(http.history.get.filter((r) => r.url === PREVIEW)).toHaveLength(1);
      expect(writes()).toEqual([]);
    });

    it("is there for every reader of a started session, also someone else's, and says nothing to do for a pending one", async () => {
      await openStation(startedSession({ startedBy: OTHER, startedByName: "Lan" }));
      expect(screen.getByText(C.notice.takenTitle("Lan"))).toBeOnTheScreen();
      expect(screen.getByLabelText(P.tryScan.label)).toBeEnabled();
      expect(screen.queryByRole("button", { name: P.complete.action })).toBeNull();
    });

    it("is not offered before the session starts", async () => {
      await openStation(apiSession());
      expect(screen.queryByLabelText(P.tryScan.label)).toBeNull();
    });
  });

  describe("Đã kiểm thùng (set printed on the web first)", () => {
    it("is locked with 'In bộ mẫu in trên web trước' while the set was never printed — no print button, no link", async () => {
      await openStation(printedSession({ printSet: null }));
      expect(completeButton()).toBeDisabled();
      expect(screen.getAllByText(P.blocked.notPrinted).length).toBeGreaterThan(0);
      expect(screen.queryByRole("link")).toBeNull();
      expect(screen.queryByRole("button", { name: /in bộ mẫu in|in nhãn|tải/i })).toBeNull();
    });

    it("is locked with the number of cartons whose label is to be printed again", async () => {
      const base = printedSession();
      await openStation({
        ...base,
        cartons: [printedCarton(), printedCarton({ ...base.cartons[1], needsReprint: true })],
      });
      expect(completeButton()).toBeDisabled();
      expect(screen.getAllByText(P.blocked.reprint(1)).length).toBeGreaterThan(0);
    });

    it("is locked for a carton that came after the set and has no label yet", async () => {
      const base = printedSession();
      await openStation({
        ...base,
        cartons: [...base.cartons, apiCarton({ packageNo: 3, lpn: "LPN000003" })],
      });
      expect(completeButton()).toBeDisabled();
      expect(screen.getAllByText(P.blocked.noLabel(1)).length).toBeGreaterThan(0);
    });

    it("is open once the set was printed; one tap, one POST, no scan before it", async () => {
      http
        .onPost(`${CARTON_CHECK_PATH}/packing-completion`)
        .reply(200, { ...pickedTask({ packStatus: "COMPLETED" }), shipments: [] });
      const user = await openStation(printedSession());
      expect(completeButton()).toBeEnabled();
      expect(
        screen.getByText(P.printedLine(formatDateTime("2026-10-10T03:05:00Z"), "Hoàng Anh Tuấn")),
      ).toBeOnTheScreen();
      await user.press(completeButton());
      await user.press(await screen.findByRole("button", { name: P.complete.submitFull }));
      await waitFor(() => expect(posts()).toEqual([`${CARTON_CHECK_PATH}/packing-completion`]));
      expect(JSON.parse(String(http.history.post[0]?.data))).toMatchObject({ partial: false });
    });

    it("a partial delivery names the missing units as counted in the cartons and needs a note", async () => {
      http
        .onPost(`${CARTON_CHECK_PATH}/packing-completion`)
        .reply(200, pickedTask({ packStatus: "IN_PROGRESS" }));
      const base = printedSession();
      const user = await openStation({ ...base, cartons: [base.cartons[0] ?? printedCarton()] });
      await user.press(completeButton());
      expect(
        await screen.findByText(P.complete.missingLine("MUG-WHT-11", 0, 10)),
      ).toBeOnTheScreen();
      expect(screen.getByText(P.complete.modePartialHint)).toBeOnTheScreen();
      expect(screen.queryByText(/dán nhãn|quét/i)).toBeNull();
      await user.type(await screen.findByLabelText(C.complete.note), "Thùng hỏng đã loại");
      await user.press(screen.getByRole("button", { name: C.complete.submitPartial }));
      await waitFor(() => expect(posts()).toEqual([`${CARTON_CHECK_PATH}/packing-completion`]));
      expect(JSON.parse(String(http.history.post[0]?.data))).toMatchObject({
        partial: true,
        note: "Thùng hỏng đã loại",
      });
    });

    it("with every carton removed there is nothing to ship: locked with its line", async () => {
      await openStation(
        printedSession({ cartons: [apiCarton({ status: "REMOVED", removalReason: "DAMAGED" })] }),
      );
      expect(completeButton()).toBeDisabled();
      expect(screen.getAllByText(P.blocked.nothing).length).toBeGreaterThan(0);
    });

    // WF4-K2: a held order waits for Sale
    it("a held order is locked with the hold reason", async () => {
      await openStation(printedSession({ holdReason: "PAYMENT" }));
      expect(completeButton()).toBeDisabled();
      expect(screen.getAllByText(C.hold.blocked("Vấn đề thanh toán")).length).toBeGreaterThan(0);
    });

    it("the BE refusing a set that was printed meanwhile elsewhere says it on the web, in one line", async () => {
      http
        .onPost(`${CARTON_CHECK_PATH}/packing-completion`)
        .reply(409, { success: false, errorCode: "PACK_PRINT_SET_NOT_PRINTED" });
      const user = await openStation(printedSession());
      await user.press(completeButton());
      await user.press(await screen.findByRole("button", { name: P.complete.submitFull }));
      expect(await screen.findByText(P.errors.PACK_PRINT_SET_NOT_PRINTED)).toBeOnTheScreen();
    });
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

  it("the station says 'Kiểm thùng', never the old scanning or labelling words", async () => {
    await openStation(printedSession());
    expect(screen.getByRole("header", { name: "Kiểm thùng" })).toBeOnTheScreen();
    expect(screen.queryByText(/dán nhãn|đã quét|quét lại/i)).toBeNull();
  });

  // Review: a state with no action says why (web noActionText)
  it("a completed session says it is done", async () => {
    await openStation({ ...printedSession(), status: "COMPLETED" });
    expect(screen.getByText(C.notice.readOnlyDone)).toBeOnTheScreen();
  });

  it("says each carton's state: not checked, checked, label to be printed again", async () => {
    await openStation(
      startedSession({
        printSet: { printedAt: "2026-10-10T03:05:00Z", count: 4 },
        cartons: [
          labeledCarton(),
          printedCarton({ packageNo: 2, lpn: "LPN000002", labelCode: "SO-20261010-000431-C2" }),
          printedCarton({
            packageNo: 3,
            lpn: "LPN000003",
            labelCode: "SO-20261010-000431-C3",
            labelVersion: 2,
            needsReprint: true,
          }),
          apiCarton({
            packageNo: 4,
            lpn: "LPN000004",
            status: "REMOVED",
            removalReason: "DAMAGED",
          }),
        ],
      }),
    );
    expect(screen.getByText(P.phase.checked)).toBeOnTheScreen();
    expect(screen.getByText(P.phase.toCheck)).toBeOnTheScreen();
    expect(screen.getByText(P.phase.needsReprint)).toBeOnTheScreen();
    expect(screen.getByText(P.labelBarcode("SO-20261010-000431-C1-V1"))).toBeOnTheScreen();
    expect(screen.getByText(P.progress(1, 3))).toBeOnTheScreen();
  });

  // Review / BR-11: the instalment due before delivery is said while checking
  it("warns of the payment due before handover", async () => {
    await openStation(startedSession({ paymentDue: { amount: 500000, currency: "VND" } }));
    expect(screen.getByText(C.notice.paymentTitle, { exact: false })).toBeOnTheScreen();
  });

  it("someone else's session is read only", async () => {
    await openStation(startedSession({ startedBy: OTHER, startedByName: "Lan" }));
    expect(screen.getByText(C.notice.takenTitle("Lan"))).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: P.complete.action })).toBeNull();
  });

  it("a reader only sees", async () => {
    await openStation(startedSession(), PICKER_ID, [...IDENTITIES.qcStaff.permissions]);
    expect(screen.getByText(C.notice.viewOnly)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: P.complete.action })).toBeNull();
  });
});
