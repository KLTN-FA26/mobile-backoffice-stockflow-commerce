import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router } from "expo-router";
import { toast as sonner } from "sonner-native";

import {
  FULFILLMENT_ERROR_MESSAGES,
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
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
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

  // Docs 07 §4.4 step 9: the whole carton is reported short at its location, with a reason
  it("reports a carton short after scanning its location", async () => {
    http
      .onPost(`${LINES}/${apiPickLine().lineId}/short`)
      .reply(200, apiPickLine({ status: "SHORT", shortQty: 3 }));
    const user = await open();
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

// PICK-LPN-0303 (docs 07 §4.2 step 5): one input, only the LPN — any open line, any order, no bin scan
describe("continuous pick scan", () => {
  it("confirms the line of a scanned LPN at once with the line's own location", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(200, picked(PICK_LINE_2));
    const user = await open(undefined, THREE);
    await send(user, LPN_2.toLowerCase());
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(http.history.post[0]?.url).toBe(confirmUrl(PICK_LINE_2));
    expect(bodies()[0]).toEqual({ locationCode: A1, lpn: LPN_2 });
    expect(typeof http.history.post[0]?.headers?.["Idempotency-Key"]).toBe("string");
    expect(await screen.findByText(S.picked(LPN_2, 2))).toBeOnTheScreen();
  });

  it("takes cartons of different bins in any order, no bin scan in between", async () => {
    http.onPost(confirmUrl(PICK_LINE_3)).reply(200, picked(PICK_LINE_3));
    http.onPost(confirmUrl(PICK_LINE_1)).reply(200, picked(PICK_LINE_1));
    const user = await open(undefined, THREE);
    await send(user, LPN_3);
    await send(user, LPN_1);
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(bodies()).toEqual([
      { locationCode: B1, lpn: LPN_3 },
      { locationCode: A1, lpn: LPN_1 },
    ]);
  });

  it("says the last carton of the task", async () => {
    http.onPost(confirmUrl(PICK_LINE_1)).reply(200, picked(PICK_LINE_1));
    const user = await open(undefined, [apiPickLine()]);
    await send(user, LPN_1);
    expect(await screen.findByText(S.pickedLast(LPN_1))).toBeOnTheScreen();
  });

  it("refuses a code that is not in the task, a bin code included, sending nothing", async () => {
    const user = await open(undefined, THREE);
    await send(user, "NOT-IN-TASK");
    expect(await screen.findByText(S.unknown)).toBeOnTheScreen();
    await send(user, A1);
    expect(http.history.post).toHaveLength(0);
  });

  // Owner: scanning again a carton already picked is still a successful scan (the camera was left on it)
  it.each(["PICKED", "STAGED", "PUT_BACK"] as const)(
    "reads a carton already %s as a quiet success, sending nothing",
    async (status) => {
      const user = await open(undefined, [
        apiPickLine(),
        { ...picked(PICK_LINE_2), status, lpn: LPN_2, sequenceNo: 2 },
      ]);
      await send(user, LPN_2);
      expect(
        await screen.findByText(PICK_LINE_ERROR_MESSAGES.alreadyPicked(LPN_2)),
      ).toBeOnTheScreen();
      expect(http.history.post).toHaveLength(0);
      expect(sonner.error).not.toHaveBeenCalled();
    },
  );

  it("answers the repeat of an already picked carton in the positive tone, over the camera too", async () => {
    const user = await open(undefined, [
      apiPickLine(),
      { ...picked(PICK_LINE_2), lpn: LPN_2, sequenceNo: 2 },
    ]);
    const push = jest.spyOn(router, "push").mockImplementation(() => undefined);
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.scan.openCamera }));
    const target = push.mock.calls[0]?.[0];
    const requestId = String(typeof target === "object" ? target.params?.requestId : "");
    push.mockRestore();
    const over: { tone: string; message: string }[] = [];
    subscribeScanFeedback(requestId, (feedback) => over.push(feedback));
    await act(async () => publishScan(requestId, LPN_2));
    await waitFor(() =>
      expect(over).toEqual([
        { tone: "positive", message: PICK_LINE_ERROR_MESSAGES.alreadyPicked(LPN_2) },
      ]),
    );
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
    await send(user, LPN_2);
    await send(user, LPN_2);
    await screen.findByText(S.picked(LPN_2, 2));
    expect(http.history.post).toHaveLength(1);
  });

  it("a repeat of the carton just confirmed is a quiet success at any time, nothing sent", async () => {
    // The reload after the confirmation still says Open: the local mark is what stops a second request
    http.onPost(confirmUrl(PICK_LINE_2)).reply(200, picked(PICK_LINE_2));
    const user = await open(undefined, THREE);
    await send(user, LPN_2);
    expect(await screen.findByText(S.picked(LPN_2, 2))).toBeOnTheScreen();
    await send(user, LPN_2);
    expect(
      await screen.findByText(PICK_LINE_ERROR_MESSAGES.alreadyPicked(LPN_2)),
    ).toBeOnTheScreen();
    // Much later it is the same: no red, no request
    const clock = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 60_000);
    await send(user, LPN_2);
    clock.mockRestore();
    expect(
      await screen.findByText(PICK_LINE_ERROR_MESSAGES.alreadyPicked(LPN_2)),
    ).toBeOnTheScreen();
    expect(screen.queryByText(S.unknown)).toBeNull();
    expect(http.history.post).toHaveLength(1);
    expect(sonner.error).not.toHaveBeenCalled();
  });

  it("drops the local mark once the reloaded line is not Open: a line reset elsewhere is never read as picked", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(200, picked(PICK_LINE_2));
    const user = await open(undefined, THREE);
    // The reload that follows the confirmation brings the line back as Short (someone reported it elsewhere)
    http
      .onGet(LINES)
      .reply(
        200,
        page(THREE.map((l) => (l.lineId === PICK_LINE_2 ? { ...l, status: "SHORT" } : l))),
      );
    await send(user, LPN_2);
    await screen.findByText(S.picked(LPN_2, 2));
    await waitFor(() =>
      expect(http.history.get.filter((r) => r.url === LINES).length).toBeGreaterThan(1),
    );
    await send(user, LPN_2);
    expect(await screen.findByText(S.unknown)).toBeOnTheScreen();
    expect(screen.queryByText(PICK_LINE_ERROR_MESSAGES.alreadyPicked(LPN_2))).toBeNull();
    expect(http.history.post).toHaveLength(1);
  });

  it("PICK_LINE_NOT_OPEN reloads the list silently: no toast, no message, and the rescan is a quiet success", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(409, {
      success: false,
      errorCode: "PICK_LINE_NOT_OPEN",
      message: "x",
    });
    const user = await open(undefined, THREE);
    const loads = () => http.history.get.filter((r) => r.url === LINES).length;
    const before = loads();
    // The line was taken elsewhere: the reload brings it back Picked
    http
      .onGet(LINES)
      .reply(
        200,
        page(
          THREE.map((l) => (l.lineId === PICK_LINE_2 ? picked(PICK_LINE_2) : l)).map((l) =>
            l.lineId === PICK_LINE_2 ? { ...l, lpn: LPN_2 } : l,
          ),
        ),
      );
    await send(user, LPN_2);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    await waitFor(() => expect(loads()).toBeGreaterThan(before));
    expect(sonner.error).not.toHaveBeenCalled();
    expect(screen.queryByText(PICK_LINE_ERROR_MESSAGES.lineNotOpen)).toBeNull();
    expect(screen.queryByText(S.unknown)).toBeNull();
    await send(user, LPN_2);
    expect(
      await screen.findByText(PICK_LINE_ERROR_MESSAGES.alreadyPicked(LPN_2)),
    ).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(1);
  });

  // The key belongs to the line: a lost connection keeps it for the rescan, another line has its own
  it("keeps one idempotency key per line: a retry reuses it, another line gets its own", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).networkErrorOnce();
    http.onPost(confirmUrl(PICK_LINE_2)).reply(200, picked(PICK_LINE_2));
    http.onPost(confirmUrl(PICK_LINE_1)).reply(200, picked(PICK_LINE_1));
    const user = await open(undefined, THREE);
    await send(user, LPN_2);
    expect(await screen.findByText(S.notSent)).toBeOnTheScreen();
    await send(user, LPN_1);
    await screen.findByText(S.picked(LPN_1, 2));
    await send(user, LPN_2);
    await screen.findByText(S.picked(LPN_2, 1));
    const keys = http.history.post.map((r) => r.headers?.["Idempotency-Key"]);
    expect(keys).toHaveLength(3);
    // line 2 twice (same key), line 1 in between (its own)
    expect(keys[2]).toBe(keys[0]);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("scans in quick succession are all sent, one after another", async () => {
    http.onPost(confirmUrl(PICK_LINE_1)).reply(200, picked(PICK_LINE_1));
    http.onPost(confirmUrl(PICK_LINE_2)).reply(200, picked(PICK_LINE_2));
    const user = await open(undefined, THREE);
    await send(user, LPN_1);
    await send(user, LPN_2);
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(await screen.findByText(S.picked(LPN_2, 1))).toBeOnTheScreen();
  });

  it("points to the next bin, following the BE route when it loads", async () => {
    http.onGet(`${TASK}/route`).reply(200, [
      { sequence: 1, locationCode: B1, lineIds: [PICK_LINE_3] },
      { sequence: 2, locationCode: A1, lineIds: [PICK_LINE_1, PICK_LINE_2] },
    ]);
    await open(undefined, THREE);
    // Walking order alone would say A1
    expect(await screen.findByText(S.next(B1))).toBeOnTheScreen();
  });

  it("falls back to the walking order when the route does not load", async () => {
    await open(undefined, THREE);
    expect(await screen.findByText(S.next(A1))).toBeOnTheScreen();
  });

  it("keeps the BE as the final authority, in the feedback and with no toast", async () => {
    http.onPost(confirmUrl(PICK_LINE_2)).reply(409, {
      success: false,
      errorCode: "PICK_ITEM_MISMATCH",
      message: "x",
      details: { expectedLpn: LPN_2 },
    });
    http.onPost(confirmUrl(PICK_LINE_1)).reply(409, {
      success: false,
      errorCode: "PICK_LOCATION_MISMATCH",
      message: "x",
      details: { expectedLocationCode: A1 },
    });
    const user = await open(undefined, THREE);
    await send(user, LPN_2);
    expect(await screen.findByText(PICK_LINE_ERROR_MESSAGES.itemMismatch(LPN_2))).toBeOnTheScreen();
    await send(user, LPN_1);
    // PICK-LPN (web 03/12): the BE no longer says "wrong location" at confirm — the generic line, under no field
    expect(await screen.findByText(FULFILLMENT_ERROR_MESSAGES.generic)).toBeOnTheScreen();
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
    const requestId = String(params?.requestId);
    expect(params?.mode).toBe("continuous");
    push.mockRestore();
    const over: string[] = [];
    subscribeScanFeedback(requestId, (feedback) => over.push(feedback.message));
    await act(async () => publishScan(requestId, LPN_2));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(bodies()[0]).toEqual({ locationCode: A1, lpn: LPN_2 });
    await waitFor(() => expect(over).toEqual([S.picked(LPN_2, 2)]));
  });

  // Mobile: an open line is reported short from the list, no selecting first
  it("reports an open line short straight from the list", async () => {
    http.onPost(`${LINES}/${PICK_LINE_2}/short`).reply(200, apiPickLine({ status: "SHORT" }));
    const user = await open(undefined, THREE);
    const second = screen.getAllByRole("button", { name: L.shortAction })[1];
    if (!second) throw new Error("no short button on the second line");
    await user.press(second);
    await scan(user, L.shortScanLocation, A1);
    await user.press(screen.getByRole("radio", { name: L.shortReasons.NOT_FOUND }));
    // The panel sits above the list: its submit is the first button of that name
    const submit = screen.getAllByRole("button", { name: L.shortTitle })[0];
    if (!submit) throw new Error("no short panel");
    await user.press(submit);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(http.history.post[0]?.url).toBe(`${LINES}/${PICK_LINE_2}/short`);
  });
});
