import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router } from "expo-router";
import { toast as sonner } from "sonner-native";

import {
  PICK_LINE_ERROR_MESSAGES,
  PICK_LINE_LABELS as L,
  TOAST_MESSAGES,
  UI_LABELS,
  WAREHOUSE_LOCATION_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS, PICK_SCAN_LABELS as S } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { publishScan, subscribeScanFeedback } from "@/components/mobile/scan/scan-bus";

import { renderRoutes } from "@/test/render-route";

import { IDENTITIES } from "../__fixtures__/identities";
import {
  LPN_1,
  PICK_LINE_1,
  LPN_2,
  LPN_3,
  PICK_LINE_2,
  PICK_LINE_3,
  apiPickLine,
} from "../__fixtures__/pick-lines";
import { PICKER_ID, TASK_ID, WAREHOUSE_ID, apiTask } from "../__fixtures__/task";
import { PickingStationScreen } from "../components/PickingStationScreen";

const F = UI_LABELS.fulfillment;
const http = new MockAdapter(api);
const TASK = `/fulfillment/tasks/${TASK_ID}`;
const LINES = `${TASK}/pick-lines`;
const CONFIRM = `${LINES}/${apiPickLine().lineId}/confirmation`;
const STAFF = IDENTITIES.warehouseStaff.permissions;

function Station() {
  return <PickingStationScreen id={TASK_ID} />;
}

async function open(
  task = apiTask({ pickStatus: "PICKING", taskNumber: "PK-1" }),
  lines = [apiPickLine()],
  me = PICKER_ID,
  permissions: readonly string[] = STAFF,
) {
  http.onGet(TASK).reply(200, task);
  http.onGet(LINES).reply(200, {
    items: lines,
    page: 0,
    size: 200,
    totalElements: lines.length,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  });
  await renderRoutes(
    { [`fulfillment/picking/${TASK_ID}`]: Station, scanner: () => null },
    permissions,
    `/fulfillment/picking/${TASK_ID}`,
    me,
  );
  await screen.findByRole("header", { name: F.taskTitle("PK-1") });
  return userEvent.setup();
}

const A1 = "HN-A01-01-01-A";
const B1 = "HN-A02-02-01-B";
/** Two cartons at A1, one at B1 (the fixture's walking order: A1, then B1). */
const THREE = [
  apiPickLine(),
  apiPickLine({ lineId: PICK_LINE_2, sequenceNo: 2, lpn: LPN_2, sku: "TEE-BLK-S" }),
  apiPickLine({ lineId: PICK_LINE_3, sequenceNo: 3, lpn: LPN_3, sku: "CAP", locationCode: B1 }),
];
const confirmUrl = (lineId: string) => `${LINES}/${lineId}/confirmation`;
const picked = (lineId: string) => apiPickLine({ lineId, status: "PICKED", pickedQty: 3 });
const field = () => screen.getByLabelText(S.field.label);
const send = (user: ReturnType<typeof userEvent.setup>, code: string) =>
  user.type(field(), code, { submitEditing: true });
const bodies = () => http.history.post.map((r) => JSON.parse(String(r.data)));
const scan = (user: ReturnType<typeof userEvent.setup>, label: string, code: string) =>
  user.type(screen.getByLabelText(label), code, { submitEditing: true });

beforeEach(() => http.reset());

describe("picking station", () => {
  it("shows the progress and where to go for the open line", async () => {
    await open();
    expect(screen.getByText(L.progress(0, 1))).toBeOnTheScreen();
    expect(screen.getByText(S.next("HN-A01-01-01-A"))).toBeOnTheScreen();
  });

  // Mobile: the line's location on the warehouse map, for whoever may read the map
  it("shows where to go on the warehouse map", async () => {
    http.onGet(TASK).reply(200, apiTask({ pickStatus: "PICKING", taskNumber: "PK-1" }));
    http.onGet(LINES).reply(200, {
      items: [apiPickLine()],
      page: 0,
      size: 200,
      totalElements: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    await renderRoutes(
      { [`fulfillment/picking/${TASK_ID}`]: Station, "place-map": () => null },
      [...STAFF, WAREHOUSE_LOCATION_PERMISSIONS.read],
      `/fulfillment/picking/${TASK_ID}`,
      PICKER_ID,
    );
    const user = userEvent.setup();
    await user.press(
      await screen.findByRole("button", {
        name: MOBILE_LABELS.warehouseMap.viewOnMapFor("HN-A01-01-01-A"),
      }),
    );
    await waitFor(() => expect(screen).toHavePathname("/place-map"));
    expect(screen).toHaveSearchParams({ focus: "HN-A01-01-01-A", warehouseId: WAREHOUSE_ID });
  });

  // Manual fallback (tap a line): the line's own two-step card — location, then carton — still works
  it("a tapped line opens its own card; a wrong location is refused without sending", async () => {
    const user = await open();
    await user.press(screen.getByRole("button", { name: L.selectLine(1) }));
    await scan(user, L.scanLocation, "HN-Z99");
    expect(
      await screen.findByText(PICK_LINE_ERROR_MESSAGES.locationMismatch("HN-A01-01-01-A")),
    ).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("confirms a tapped line with the location and the LPN, with an idempotency key", async () => {
    http.onPost(CONFIRM).reply(200, apiPickLine({ status: "PICKED", pickedQty: 3 }));
    const user = await open();
    await user.press(screen.getByRole("button", { name: L.selectLine(1) }));
    await scan(user, L.scanLocation, "hn-a01-01-01-a");
    await scan(user, L.scanLpn, LPN_1);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(bodies()[0]).toEqual({ locationCode: "HN-A01-01-01-A", lpn: LPN_1 });
    expect(typeof http.history.post[0]?.headers?.["Idempotency-Key"]).toBe("string");
  });

  it("puts a wrong-LPN refusal under the LPN field of a tapped line", async () => {
    http.onPost(CONFIRM).reply(409, {
      success: false,
      errorCode: "PICK_LPN_MISMATCH",
      message: "x",
      details: { expectedLpn: LPN_1 },
    });
    const user = await open();
    await user.press(screen.getByRole("button", { name: L.selectLine(1) }));
    await scan(user, L.scanLocation, "HN-A01-01-01-A");
    await scan(user, L.scanLpn, "LPN-OTHER");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
  });

  it("goes back from a tapped line to the continuous scan input", async () => {
    const user = await open();
    await user.press(screen.getByRole("button", { name: L.selectLine(1) }));
    expect(screen.queryByLabelText(S.field.label)).toBeNull();
    await user.press(screen.getByRole("button", { name: S.backToScan }));
    expect(screen.getByLabelText(S.field.label)).toBeOnTheScreen();
  });

  // Docs 07 §4.4 step 9: the whole carton is reported short at its location, with a reason
  it("reports a carton short after scanning its location", async () => {
    http
      .onPost(`${LINES}/${apiPickLine().lineId}/short`)
      .reply(200, apiPickLine({ status: "SHORT", shortQty: 3 }));
    const user = await open();
    await user.press(screen.getByRole("button", { name: L.selectLine(1) }));
    await user.press(screen.getByRole("button", { name: L.shortAction }));
    await scan(user, L.shortScanLocation, "HN-A01-01-01-A");
    await user.press(screen.getByRole("radio", { name: L.shortReasons.NOT_FOUND }));
    await user.press(screen.getByRole("button", { name: L.shortTitle }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      locationCode: "HN-A01-01-01-A",
      reason: "NOT_FOUND",
    });
  });

  // Review: a short report says so (the order goes on hold)
  it("says the carton was reported short", async () => {
    http
      .onPost(`${LINES}/${apiPickLine().lineId}/short`)
      .reply(200, apiPickLine({ status: "SHORT", shortQty: 3 }));
    const user = await open();
    await user.press(screen.getByRole("button", { name: L.selectLine(1) }));
    await user.press(screen.getByRole("button", { name: L.shortAction }));
    await scan(user, L.shortScanLocation, "HN-A01-01-01-A");
    await user.press(screen.getByRole("radio", { name: L.shortReasons.NOT_FOUND }));
    await user.press(screen.getByRole("button", { name: L.shortTitle }));
    await waitFor(() =>
      expect(sonner.success).toHaveBeenCalledWith(
        TOAST_MESSAGES.fulfillment.shortReported("TEE-BLK-M", LPN_1),
      ),
    );
  });

  // Review: a BE location refusal reopens the location scan
  it("reopens the location after the BE refuses it on a short report", async () => {
    http
      .onPost(`${LINES}/${apiPickLine().lineId}/short`)
      .reply(409, { success: false, errorCode: "PICK_LOCATION_MISMATCH", message: "x" });
    const user = await open();
    await user.press(screen.getByRole("button", { name: L.selectLine(1) }));
    await user.press(screen.getByRole("button", { name: L.shortAction }));
    await scan(user, L.shortScanLocation, "HN-A01-01-01-A");
    await user.press(screen.getByRole("radio", { name: L.shortReasons.NOT_FOUND }));
    await user.press(screen.getByRole("button", { name: L.shortTitle }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText(L.locationOk("HN-A01-01-01-A"))).toBeNull());
  });

  // Review / docs 20 §4.9: a carton already in the staging area can still be reported short
  it("offers the short report on a staged line", async () => {
    http
      .onPost(`${LINES}/${apiPickLine().lineId}/short`)
      .reply(200, apiPickLine({ status: "SHORT" }));
    const user = await open(
      apiTask({ pickStatus: "PICKING", destination: "STAGING", taskNumber: "PK-1" }),
      [apiPickLine({ status: "STAGED", stagedLocationCode: "HN-STAGE-01", pickedQty: 3 })],
    );
    await user.press(screen.getByRole("button", { name: L.shortAction }));
    await scan(user, L.shortScanLocation, "HN-STAGE-01");
    await user.press(screen.getByRole("radio", { name: L.shortReasons.DAMAGED }));
    await user.press(screen.getByRole("button", { name: L.shortTitle }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      locationCode: "HN-STAGE-01",
      reason: "DAMAGED",
    });
  });

  it("starts picking a pending task in one tap", async () => {
    http.onPost(`${TASK}/picking-start`).reply(200, apiTask({ pickStatus: "PICKING" }));
    const user = await open(apiTask({ pickStatus: "PENDING", taskNumber: "PK-1" }), []);
    await user.press(screen.getByRole("button", { name: F.action.startPicking }));
    await waitFor(() =>
      expect(http.history.post.map((r) => r.url)).toEqual([`${TASK}/picking-start`]),
    );
  });

  it("completes picking after asking, once every line is picked", async () => {
    http.onPost(`${TASK}/picking-completion`).reply(200, apiTask({ pickStatus: "PICKED" }));
    const user = await open(apiTask({ pickStatus: "PICKING", taskNumber: "PK-1" }), [
      apiPickLine({ status: "PICKED", pickedQty: 3 }),
    ]);
    await user.press(screen.getByRole("button", { name: F.action.completePicking }));
    expect(await screen.findByText(F.confirm.completePicking("PK-1"))).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: F.action.completePicking }));
    await waitFor(() =>
      expect(http.history.post.map((r) => r.url)).toEqual([`${TASK}/picking-completion`]),
    );
  });

  it("someone else's task is read only", async () => {
    await open(undefined, undefined, "8f2e1d3c-4b5a-4c6d-8e7f-9a8b7c6d5e4f");
    expect(screen.queryByLabelText(S.field.label)).toBeNull();
    expect(screen.getByText(F.noActions.notAssignee)).toBeOnTheScreen();
  });

  it("a picked task has no picking action", async () => {
    await open(apiTask({ pickStatus: "PICKED", taskNumber: "PK-1" }), [
      apiPickLine({ status: "PICKED", pickedQty: 3 }),
    ]);
    expect(screen.queryByRole("button", { name: F.action.completePicking })).toBeNull();
    expect(screen.queryByLabelText(S.field.label)).toBeNull();
  });
});

// PICK-FAST-0303 (docs 07 §4.2 step 5): one scan input — a bin once, then its cartons in any order
describe("continuous pick scan", () => {
  it("makes a scanned bin current and says how many cartons it has", async () => {
    const user = await open(undefined, THREE);
    await send(user, A1.toLowerCase());
    expect(await screen.findByText(S.binOk(A1, 2))).toBeOnTheScreen();
    expect(screen.getByText(S.binLeft(2))).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("confirms a carton of the current bin at once with that bin and the LPN", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(200, picked(PICK_LINE_2));
    const user = await open(undefined, THREE);
    await send(user, A1);
    // Any order within the bin: the second line first
    await send(user, LPN_2);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(http.history.post[0]?.url).toBe(confirmUrl(PICK_LINE_2));
    expect(bodies()[0]).toEqual({ locationCode: A1, lpn: LPN_2 });
    expect(typeof http.history.post[0]?.headers?.["Idempotency-Key"]).toBe("string");
    expect(await screen.findByText(S.picked(LPN_2, 1))).toBeOnTheScreen();
  });

  it("asks for a bin before a carton, sending nothing", async () => {
    const user = await open(undefined, THREE);
    await send(user, LPN_1);
    expect(await screen.findByText(S.needBin)).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("refuses a carton of another bin locally, naming that bin", async () => {
    const user = await open(undefined, THREE);
    await send(user, A1);
    await send(user, LPN_3);
    expect(await screen.findByText(S.wrongBin(B1))).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("checks cartons against the bin scanned last after switching bins", async () => {
    http.onPost(confirmUrl(PICK_LINE_3)).reply(200, picked(PICK_LINE_3));
    const user = await open(undefined, THREE);
    await send(user, A1);
    await send(user, B1);
    await send(user, LPN_1);
    expect(await screen.findByText(S.wrongBin(A1))).toBeOnTheScreen();
    await send(user, LPN_3);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(bodies()[0]).toEqual({ locationCode: B1, lpn: LPN_3 });
  });

  it("refuses a code that is not in the task", async () => {
    const user = await open(undefined, THREE);
    await send(user, A1);
    await send(user, "NOT-IN-TASK");
    expect(await screen.findByText(S.unknown)).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("a carton scanned twice in a row is sent once", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve([200, picked(PICK_LINE_2)]), 30);
        }),
    );
    const user = await open(undefined, THREE);
    await send(user, A1);
    await send(user, LPN_2);
    await send(user, LPN_2);
    await screen.findByText(S.picked(LPN_2, 1));
    expect(http.history.post).toHaveLength(1);
  });

  it("offers the next bin after the last carton of the bin", async () => {
    http.onPost(confirmUrl(PICK_LINE_1)).reply(200, picked(PICK_LINE_1));
    http.onPost(confirmUrl(PICK_LINE_2)).reply(200, picked(PICK_LINE_2));
    const user = await open(undefined, THREE);
    await send(user, A1);
    await send(user, LPN_1);
    await send(user, LPN_2);
    expect(await screen.findByText(S.binFinished(A1))).toBeOnTheScreen();
    expect(screen.getByText(S.next(B1))).toBeOnTheScreen();
    expect(screen.getByText(S.noBin)).toBeOnTheScreen();
  });

  it("suggests the next bin along the BE route when it loads", async () => {
    http.onGet(`${TASK}/route`).reply(200, [
      { sequence: 1, locationCode: B1, lineIds: [PICK_LINE_3] },
      { sequence: 2, locationCode: A1, lineIds: [apiPickLine().lineId, PICK_LINE_2] },
    ]);
    await open(undefined, THREE);
    // Walking order alone would say A1
    expect(await screen.findByText(S.next(B1))).toBeOnTheScreen();
  });

  it("falls back to the walking order when the route does not load", async () => {
    await open(undefined, THREE);
    expect(await screen.findByText(S.next(A1))).toBeOnTheScreen();
  });

  it("keeps the BE as the final authority: a refused bin releases the current bin", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(409, {
      success: false,
      errorCode: "PICK_LOCATION_MISMATCH",
      message: "x",
      details: { expectedLocationCode: A1 },
    });
    const user = await open(undefined, THREE);
    await send(user, A1);
    await send(user, LPN_2);
    expect(
      await screen.findByText(PICK_LINE_ERROR_MESSAGES.locationMismatch(A1)),
    ).toBeOnTheScreen();
    expect(screen.getByText(S.noBin)).toBeOnTheScreen();
    expect(sonner.error).not.toHaveBeenCalled();
  });

  it("says a wrong carton the BE refuses in the feedback, with no toast", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(409, {
      success: false,
      errorCode: "PICK_ITEM_MISMATCH",
      message: "x",
      details: { expectedLpn: LPN_2 },
    });
    const user = await open(undefined, THREE);
    await send(user, A1);
    await send(user, LPN_2);
    expect(await screen.findByText(PICK_LINE_ERROR_MESSAGES.itemMismatch(LPN_2))).toBeOnTheScreen();
    expect(sonner.error).not.toHaveBeenCalled();
  });

  it("works from the continuous camera and answers over it", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(200, picked(PICK_LINE_2));
    const user = await open(undefined, THREE);
    // The route push is stubbed: the real camera screen covers the station, which stays mounted under it
    const push = jest.spyOn(router, "push").mockImplementation(() => undefined);
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.openCamera }));
    const target = push.mock.calls[0]?.[0];
    const params = typeof target === "object" ? target.params : undefined;
    const requestId = params?.requestId;
    expect(params?.mode).toBe("continuous");
    push.mockRestore();
    const over: string[] = [];
    subscribeScanFeedback(String(requestId), (feedback) => over.push(feedback.message));
    await act(async () => publishScan(String(requestId), A1));
    await act(async () => publishScan(String(requestId), LPN_2));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(bodies()[0]).toEqual({ locationCode: A1, lpn: LPN_2 });
    await waitFor(() => expect(over).toEqual([S.binOk(A1, 2), S.picked(LPN_2, 1)]));
  });
});
