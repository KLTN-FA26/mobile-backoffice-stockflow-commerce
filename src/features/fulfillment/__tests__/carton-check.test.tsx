import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { UI_LABELS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { renderRoutes } from "@/test/render-route";

import {
  CARTON_CHECK_PATH,
  QUEUE_PATH,
  allLabeledSession,
  apiSession,
  checkedCarton,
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
const posts = () => http.history.post.map((r) => r.url);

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
  it("starts the check of a pending order", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/packing-start`).reply(200, startedSession());
    const user = await openStation(apiSession());
    await user.press(screen.getByRole("button", { name: C.action.start }));
    await waitFor(() => expect(posts()).toEqual([`${CARTON_CHECK_PATH}/packing-start`]));
  });

  it("checks a scanned carton", async () => {
    http
      .onPost(`${CARTON_CHECK_PATH}/carton-checks`)
      .reply(200, startedSession({ cartons: [checkedCarton()] }));
    const user = await openStation(startedSession());
    await user.type(screen.getByLabelText(C.scan.label), "LPN000001", { submitEditing: true });
    await waitFor(() => expect(posts()).toEqual([`${CARTON_CHECK_PATH}/carton-checks`]));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ lpn: "LPN000001" });
    expect(await screen.findByText(C.scan.checked("LPN000001"))).toBeOnTheScreen();
  });

  it("labels the checked cartons", async () => {
    http.onPost(`${CARTON_CHECK_PATH}/carton-labels`).reply(200, startedSession());
    const user = await openStation(startedSession({ cartons: [checkedCarton()] }));
    await user.press(screen.getByRole("button", { name: C.action.labelAll }));
    await waitFor(() => expect(posts()).toEqual([`${CARTON_CHECK_PATH}/carton-labels`]));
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
  it("a held order cannot be labeled or completed, with the reason", async () => {
    await openStation(startedSession({ holdReason: "PAYMENT", cartons: [checkedCarton()] }));
    expect(screen.getByRole("button", { name: C.action.complete })).toBeDisabled();
    expect(screen.queryByRole("button", { name: C.action.labelAll })).toBeDisabled();
  });

  // Review: a state with no action says why (web noActionText)
  it("a completed session says it is done", async () => {
    await openStation({ ...allLabeledSession(), status: "COMPLETED" });
    expect(screen.getByText(C.notice.readOnlyDone)).toBeOnTheScreen();
  });

  // Review / WF4-K2: on a held order a checked carton's label stays, locked with the reason
  it("a held order shows each carton's label locked", async () => {
    await openStation(startedSession({ holdReason: "PAYMENT", cartons: [checkedCarton()] }));
    expect(screen.getByRole("button", { name: `${C.action.label} LPN000001` })).toBeDisabled();
  });

  // Review / BR-11: the instalment due before delivery is said while checking
  it("warns of the payment due before handover", async () => {
    await openStation(startedSession({ paymentDue: { amount: 500000, currency: "VND" } }));
    expect(screen.getByText(C.notice.paymentTitle, { exact: false })).toBeOnTheScreen();
  });

  it("someone else's session is read only", async () => {
    await openStation(startedSession({ startedBy: OTHER, startedByName: "Lan" }));
    expect(screen.getByText(C.notice.takenTitle("Lan"))).toBeOnTheScreen();
    expect(screen.queryByLabelText(C.scan.label)).toBeNull();
  });

  it("a reader only sees", async () => {
    await openStation(startedSession(), PICKER_ID, [...IDENTITIES.qcStaff.permissions]);
    expect(screen.getByText(C.notice.viewOnly)).toBeOnTheScreen();
    expect(screen.queryByLabelText(C.scan.label)).toBeNull();
    expect(screen.queryByRole("button", { name: C.action.complete })).toBeNull();
  });
});
