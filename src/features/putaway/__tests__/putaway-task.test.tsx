import { act, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";
import { router } from "expo-router";

import {
  PUTAWAY_DETAIL_LABELS as D,
  PUTAWAY_ERROR_MESSAGES as M,
  PUTAWAY_FIELD_MESSAGES as F,
  PUTAWAY_TASK_PERMISSIONS as P,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS, PUTAWAY_SCAN_LABELS as S } from "@/constants/mobile";
import { PUTAWAY_MOBILE_LABELS as PM } from "@/constants/mobile/putaway";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { publishScan, subscribeScanFeedback } from "@/components/mobile/scan/scan-bus";
import { Text } from "@/components/ui";

import { renderRoutes } from "@/test/render-route";

import { PUTAWAY_CARTON_HERO_TEST_ID } from "../components/PutawayCartonHero";
import { HELD_CODE_TEST_ID } from "../components/PutawayHeldCodes";
import { PutawayTaskScreen } from "../components/PutawayTaskScreen";

import { task } from "./fixtures";

const http = new MockAdapter(api);
const URL = "/putaway-tasks/t-1";
const CONFIRM = `${URL}/confirmations`;
const WORKER = [P.viewPage, P.read, P.update];
const SUGGESTED = task({
  lpn: "LPN-1",
  suggestions: [
    { locationCode: "A-01-01", reason: "SAME_LOT", freeVolumeM3: 1.5, freeWeightKg: null },
    { locationCode: "A-01-02", reason: "EMPTY", freeVolumeM3: null, freeWeightKg: 200 },
  ],
});

function TaskRoute() {
  return <PutawayTaskScreen id="t-1" />;
}
function OtherTask() {
  return <Text>other-task</Text>;
}

async function open(over = SUGGESTED, permissions: readonly string[] = WORKER) {
  http.onGet(URL).reply(200, over);
  await renderRoutes(
    { "inbound/putaway/t-1": TaskRoute, "inbound/putaway/[taskId]": OtherTask },
    permissions,
    "/inbound/putaway/t-1",
  );
  await screen.findByRole("header", { name: PM.detailTitle(over.lpn ?? over.sku) });
  return userEvent.setup();
}

// One smart input takes the carton's LPN and the bin alike (owner, 2026-12-04)
const scanCode = (user: ReturnType<typeof userEvent.setup>, code: string) =>
  user.type(screen.getByLabelText(S.field.label), code, { submitEditing: true });
const scanLpn = scanCode;
const scanBin = scanCode;
const sentBody = (index: number) => JSON.parse(String(http.history.post[index]?.data));
const sentKey = (index: number) => http.history.post[index]?.headers?.["Idempotency-Key"];

beforeEach(() => {
  http.reset();
  useAppStore.setState(useAppStore.getInitialState(), true);
});

describe("putaway one carton station", () => {
  it("shows the carton and its suggested bins, best first", async () => {
    await open();
    expect(screen.getAllByText("A-01-01").length).toBeGreaterThan(0);
    expect(screen.getByText(`${D.best} · ${D.reason.SAME_LOT}`)).toBeOnTheScreen();
    expect(screen.getAllByText(task().sourceLocationCode).length).toBeGreaterThan(0);
  });

  // Owner, 2026-12-04: one smart input; each code taken is ticked under it and the hint says which code is next
  it("leads with the carton, then one input that ticks each code and says what is next", async () => {
    const user = await open();
    const hero = screen.getByTestId(PUTAWAY_CARTON_HERO_TEST_ID);
    expect(within(hero).getByText("LPN-1")).toBeOnTheScreen();
    expect(within(hero).getByText(task().sku)).toBeOnTheScreen();
    expect(within(hero).getByText("A-01-01")).toBeOnTheScreen();
    expect(screen.queryByText("—")).toBeNull();
    // A single input for both codes, no second field
    expect(screen.getAllByLabelText(S.field.label)).toHaveLength(1);
    expect(screen.getByText(S.next.lpn)).toBeOnTheScreen();
    expect(screen.queryByTestId(HELD_CODE_TEST_ID)).toBeNull();

    await scanLpn(user, "LPN-1");
    expect(screen.getAllByTestId(HELD_CODE_TEST_ID)).toHaveLength(1);
    expect(await screen.findByText(S.gotLpn("LPN-1"))).toBeOnTheScreen();
  });

  // docs 05 §4.4: scan the LPN, then the bin — the bin scan sends, with an Idempotency-Key
  it("puts away after scanning the LPN then the bin", async () => {
    http.onPost(CONFIRM).reply(200, { ...SUGGESTED, status: "DONE", targetLocationCode: "B-09" });
    const user = await open();
    await scanLpn(user, "LPN-1");
    await scanBin(user, "B-09");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(sentBody(0)).toEqual({ lpn: "LPN-1", locationCode: "B-09" });
    expect(typeof sentKey(0)).toBe("string");
  });

  // Owner, 2026-11-30: no field takes the focus by itself — the LPN scan is acknowledged, the keyboard stays put
  it("acknowledges the LPN scan without moving the focus", async () => {
    const focus = jest.requireActual<{ default: { focus: jest.Mock } }>(
      "@react-native/jest-preset/jest/MockNativeMethods",
    ).default.focus;
    const user = await open();
    focus.mockClear();
    await scanLpn(user, "LPN-1");
    expect(await screen.findByText(S.gotLpn("LPN-1"))).toBeOnTheScreen();
    expect(focus).not.toHaveBeenCalled();
  });

  // BR-07 (docs 05 §6): a suggested bin is one tap, another bin works too, no reason asked; the carton scan then sends
  it("fills the bin from a suggestion and the LPN scan sends", async () => {
    http.onPost(CONFIRM).reply(200, { ...SUGGESTED, status: "DONE" });
    const user = await open();
    await user.press(screen.getByRole("button", { name: D.chooseBin("A-01-02") }));
    expect(screen.getAllByTestId(HELD_CODE_TEST_ID)).toHaveLength(1);
    await scanLpn(user, "LPN-1");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(sentBody(0)).toEqual({ lpn: "LPN-1", locationCode: "A-01-02" });
  });

  // The codes may come in either order: the bin first holds, the LPN second sends
  it("takes the bin first and sends when the LPN follows", async () => {
    http.onPost(CONFIRM).reply(200, { ...SUGGESTED, status: "DONE" });
    const user = await open();
    await scanBin(user, "B-09");
    expect(await screen.findByText(S.gotBin("B-09"))).toBeOnTheScreen();
    expect(screen.getAllByTestId(HELD_CODE_TEST_ID)).toHaveLength(1);
    expect(http.history.post).toHaveLength(0);
    await scanLpn(user, "LPN-1");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(sentBody(0)).toEqual({ lpn: "LPN-1", locationCode: "B-09" });
  });

  it("says which carton to scan when the LPN is wrong", async () => {
    http.onPost(CONFIRM).reply(409, {
      success: false,
      errorCode: "PUTAWAY_LPN_MISMATCH",
      message: "x",
    });
    const user = await open();
    await scanLpn(user, "LPN-X");
    await scanBin(user, "B-09");
    expect(await screen.findByText(M.PUTAWAY_LPN_MISMATCH("LPN-1"))).toBeOnTheScreen();
    // The wrong carton goes, the bin stays: the right LPN sends again with the same bin
    http.onPost(CONFIRM).reply(200, { ...SUGGESTED, status: "DONE" });
    await scanLpn(user, "LPN-1");
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(sentBody(1)).toEqual({ lpn: "LPN-1", locationCode: "B-09" });
  });

  // A bin the BE refuses is dropped and the carton kept: scan another bin and it goes
  it("keeps the carton after a bin refusal and sends it to the next bin scanned", async () => {
    http
      .onPost(CONFIRM)
      .replyOnce(422, { success: false, errorCode: "LOCATION_NOT_FOUND", message: "x" });
    http.onPost(CONFIRM).reply(200, { ...SUGGESTED, status: "DONE" });
    const user = await open();
    await scanLpn(user, "LPN-1");
    await scanBin(user, "B-00");
    expect(await screen.findByText(M.LOCATION_NOT_FOUND)).toBeOnTheScreen();
    await scanBin(user, "B-09");
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(sentBody(1)).toEqual({ lpn: "LPN-1", locationCode: "B-09" });
  });

  // The same code queued twice (a camera left on it) counts once
  it("sends once when the same code is scanned twice in a row", async () => {
    http.onPost(CONFIRM).reply(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve([200, { ...SUGGESTED, status: "DONE" }]), 20);
        }),
    );
    const user = await open();
    await scanLpn(user, "LPN-1");
    await scanBin(user, "B-09");
    await scanBin(user, "B-09");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
  });

  // Owner, 2026-12-04: the camera stays open (continuous) and answers over it
  it("works from the continuous camera and answers over it", async () => {
    http.onPost(CONFIRM).reply(200, { ...SUGGESTED, status: "DONE" });
    const user = await open();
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
    await act(async () => publishScan(requestId, "B-09"));
    await waitFor(() => expect(over).toEqual([S.gotBin("B-09")]));
    await act(async () => publishScan(requestId, "LPN-1"));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(sentBody(0)).toEqual({ lpn: "LPN-1", locationCode: "B-09" });
    await waitFor(() => expect(over).toEqual([S.gotBin("B-09"), S.placed("LPN-1", "B-09")]));
  });

  // Review Focus 2: a send that failed in transit goes again with the same key (no double putaway)
  it("sends again with the same key after a network failure", async () => {
    http.onPost(CONFIRM).networkErrorOnce();
    http.onPost(CONFIRM).reply(200, { ...SUGGESTED, status: "DONE" });
    const user = await open();
    await scanLpn(user, "LPN-1");
    await scanBin(user, "B-09");
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    await user.press(await screen.findByRole("button", { name: D.submit }));
    await waitFor(() => expect(http.history.post).toHaveLength(2));
    expect(sentKey(1)).toBe(sentKey(0));
  });

  it("requires the LPN before sending", async () => {
    const user = await open();
    await user.press(screen.getByRole("button", { name: D.chooseBin("A-01-01") }));
    await user.press(screen.getByRole("button", { name: D.submit }));
    expect(await screen.findByText(F.lpnRequired)).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("sends once on a double tap", async () => {
    http.onPost(CONFIRM).reply(() => new Promise(() => undefined));
    const user = await open();
    await user.press(screen.getByRole("button", { name: D.chooseBin("A-01-01") }));
    await scanLpn(user, "LPN-1");
    const submit = screen.getByRole("button", { name: D.submit });
    await user.press(submit);
    await user.press(submit);
    await waitFor(() => expect(http.history.post).toHaveLength(1));
  });

  // BR-06 (docs 05 §6): a done task cannot change; it offers the next waiting carton with the bin just used
  it("a done task shows its bin and goes on to the next carton", async () => {
    http.onGet("/putaway-tasks").reply(200, {
      items: [task({ id: "t-2", lpn: "LPN-2" }), task({ id: "t-3", lpn: "LPN-3" })],
      page: 0,
      size: 200,
      totalElements: 2,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    useAppStore.getState().setDefaultWarehouse("u-1", "wh-1");
    http
      .onGet("/warehouses")
      .reply(200, { items: [{ id: "wh-1", prefix: "HCM", name: "Kho HCM" }] });
    const user = await open(task({ status: "DONE", targetLocationCode: "B-09" }), [
      ...WORKER,
      WAREHOUSE_PERMISSIONS.read,
    ]);
    expect(screen.getByText(D.doneTitle)).toBeOnTheScreen();
    expect(screen.getByText("B-09")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: D.submit })).toBeNull();
    await user.press(await screen.findByRole("button", { name: D.nextCarton(2) }));
    expect(await screen.findByText("other-task")).toBeOnTheScreen();
  });

  // N9: a carton of another warehouse looks for its next carton there, not in the working warehouse
  it("a done task looks for the next carton in its own warehouse", async () => {
    http.onGet("/putaway-tasks").reply(200, {
      items: [],
      page: 0,
      size: 200,
      totalElements: 0,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });
    useAppStore.getState().setDefaultWarehouse("u-1", "wh-1");
    await open(task({ status: "DONE", targetLocationCode: "B-09", warehouseId: "wh-2" }));
    await waitFor(() =>
      expect(http.history.get.find((r) => r.url === "/putaway-tasks")?.params).toMatchObject({
        warehouseId: "wh-2",
      }),
    );
  });

  it("a done task offers a retry when the next carton cannot load", async () => {
    http
      .onGet("/putaway-tasks")
      .reply(500, { success: false, errorCode: "INTERNAL", message: "x" });
    useAppStore.getState().setDefaultWarehouse("u-1", "wh-1");
    http
      .onGet("/warehouses")
      .reply(200, { items: [{ id: "wh-1", prefix: "HCM", name: "Kho HCM" }] });
    await open(task({ status: "DONE", targetLocationCode: "B-09" }), [
      ...WORKER,
      WAREHOUSE_PERMISSIONS.read,
    ]);
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: D.backToList })).toBeOnTheScreen();
  });

  it.each([
    ["CANCELLED", D.cancelledNote],
    ["IN_PROGRESS", D.cancelledNote],
  ] as const)("a %s task has no confirm", async (status, note) => {
    await open(task({ status }));
    expect(screen.getByText(note)).toBeOnTheScreen();
    expect(screen.queryByLabelText(D.lpnField)).toBeNull();
    expect(screen.queryByRole("button", { name: D.submit })).toBeNull();
  });

  it("a reader sees the carton without confirm", async () => {
    await open(SUGGESTED, [P.viewPage, P.read]);
    expect(screen.getByText(D.readOnly)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: D.submit })).toBeNull();
    expect(screen.queryByRole("button", { name: D.chooseBin("A-01-01") })).toBeNull();
  });
});
