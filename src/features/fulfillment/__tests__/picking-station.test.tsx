import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { toast as sonner } from "sonner-native";

import {
  PICK_LINE_ERROR_MESSAGES,
  PICK_LINE_LABELS as L,
  TOAST_MESSAGES,
  UI_LABELS,
  WAREHOUSE_LOCATION_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { IDENTITIES } from "../__fixtures__/identities";
import { LPN_1, apiPickLine } from "../__fixtures__/pick-lines";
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
    { [`fulfillment/picking/${TASK_ID}`]: Station },
    permissions,
    `/fulfillment/picking/${TASK_ID}`,
    me,
  );
  await screen.findByRole("header", { name: F.taskTitle("PK-1") });
  return userEvent.setup();
}
const scan = (user: ReturnType<typeof userEvent.setup>, label: string, code: string) =>
  user.type(screen.getByLabelText(label), code, { submitEditing: true });

beforeEach(() => http.reset());

describe("picking station", () => {
  it("shows the progress and where to go for the open line", async () => {
    await open();
    expect(screen.getByText(L.progress(0, 1))).toBeOnTheScreen();
    expect(screen.getAllByText("HN-A01-01-01-A").length).toBeGreaterThan(0);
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

  // Docs 07 §4.2 step 5: scan the location (checked against the line, BE PICK_LOCATION_MISMATCH) then the carton
  it("refuses a wrong location without sending", async () => {
    const user = await open();
    await scan(user, L.scanLocation, "HN-Z99");
    expect(
      await screen.findByText(PICK_LINE_ERROR_MESSAGES.locationMismatch("HN-A01-01-01-A")),
    ).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("confirms the line with the location and the LPN, with an idempotency key", async () => {
    http.onPost(CONFIRM).reply(200, apiPickLine({ status: "PICKED", pickedQty: 3 }));
    const user = await open();
    await scan(user, L.scanLocation, "hn-a01-01-01-a");
    await scan(user, L.scanLpn, LPN_1);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      locationCode: "HN-A01-01-01-A",
      lpn: LPN_1,
    });
    expect(typeof http.history.post[0]?.headers?.["Idempotency-Key"]).toBe("string");
  });

  it("puts a wrong-LPN refusal under the LPN field", async () => {
    http.onPost(CONFIRM).reply(409, {
      success: false,
      errorCode: "PICK_LPN_MISMATCH",
      message: "x",
      details: { expectedLpn: LPN_1 },
    });
    const user = await open();
    await scan(user, L.scanLocation, "HN-A01-01-01-A");
    await scan(user, L.scanLpn, "LPN-OTHER");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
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
    expect(screen.queryByLabelText(L.scanLocation)).toBeNull();
    expect(screen.getByText(F.noActions.notAssignee)).toBeOnTheScreen();
  });

  it("a picked task has no picking action", async () => {
    await open(apiTask({ pickStatus: "PICKED", taskNumber: "PK-1" }), [
      apiPickLine({ status: "PICKED", pickedQty: 3 }),
    ]);
    expect(screen.queryByRole("button", { name: F.action.completePicking })).toBeNull();
    expect(screen.queryByLabelText(L.scanLocation)).toBeNull();
  });
});
