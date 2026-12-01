import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { PUT_BACK_LABELS as P, WAREHOUSE_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { Text } from "@/components/ui";

import { renderRoutes } from "@/test/render-route";

import { IDENTITIES } from "../__fixtures__/identities";
import { LPN_1, PICK_LINE_1, apiPutBackRow } from "../__fixtures__/pick-lines";
import { PICKER_ID, TASK_ID, WAREHOUSE_ID } from "../__fixtures__/task";
import { PutBackLineScreen } from "../components/PutBackLineScreen";
import { PutBackListScreen } from "../components/PutBackListScreen";

const http = new MockAdapter(api);
const STAFF = [...IDENTITIES.warehouseStaff.permissions, WAREHOUSE_PERMISSIONS.read];
const page = (items: object[], total = items.length) => ({
  items,
  page: 0,
  size: 200,
  totalElements: total,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const PUT_BACK = `/fulfillment/tasks/${TASK_ID}/pick-lines/${PICK_LINE_1}/put-back`;

function LineStub() {
  return <Text>put-back-line</Text>;
}
function LineRoute() {
  return <PutBackLineScreen lineId={PICK_LINE_1} warehouseId={WAREHOUSE_ID} />;
}
const READER = STAFF.filter((code) => code !== "fulfillment-picking:UPDATE");
const LINE_URL = `/fulfillment/put-backs/${PICK_LINE_1}`;
const openLine = (permissions: readonly string[] = STAFF) =>
  renderRoutes(
    { [`fulfillment/put-backs/${PICK_LINE_1}`]: LineRoute },
    permissions,
    LINE_URL,
    PICKER_ID,
  );

beforeEach(() => {
  http.reset();
  http
    .onGet("/warehouses")
    .reply(200, { items: [{ id: WAREHOUSE_ID, prefix: "HN", name: "Kho HN" }] });
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse(PICKER_ID, WAREHOUSE_ID);
});

describe("put-back queue", () => {
  const open = (url = "/fulfillment/put-backs") =>
    renderRoutes(
      {
        "fulfillment/put-backs/index": PutBackListScreen,
        "fulfillment/put-backs/[lineId]": LineStub,
      },
      STAFF,
      url,
      PICKER_ID,
    );

  it("lists the cartons waiting to go back, for the default warehouse", async () => {
    http.onGet("/fulfillment/put-backs").reply(200, page([apiPutBackRow()]));
    await open();
    expect(await screen.findByText("SO-20261010-000431", { exact: false })).toBeOnTheScreen();
    expect(http.history.get.find((r) => r.url === "/fulfillment/put-backs")?.params).toMatchObject({
      warehouseId: WAREHOUSE_ID,
    });
  });

  it("flags a damaged (quarantine) carton with a badge, and only that one", async () => {
    http
      .onGet("/fulfillment/put-backs")
      .reply(
        200,
        page([
          apiPutBackRow({ quarantine: true }),
          apiPutBackRow({ lineId: "l-2", lpn: "LPN-OK-2" }),
        ]),
      );
    await open();
    expect(await screen.findByText(P.quarantineBadge)).toBeOnTheScreen();
    expect(screen.getAllByText(P.quarantineBadge)).toHaveLength(1);
  });

  it("says the queue is empty", async () => {
    http.onGet("/fulfillment/put-backs").reply(200, page([]));
    await open();
    expect(await screen.findByText(P.emptyInWarehouse)).toBeOnTheScreen();
  });

  // BE has no search: one page, filtered on the device; a cut page says so
  it("filters the loaded rows and notes a cut page", async () => {
    http.onGet("/fulfillment/put-backs").reply(200, page([apiPutBackRow()], 250));
    await open("/fulfillment/put-backs?q=ZZZ");
    expect(await screen.findByText(MOBILE_LABELS.noResultsTitle)).toBeOnTheScreen();
    expect(screen.getByText(P.truncated(1, 250))).toBeOnTheScreen();
  });

  it("opens the put-back of a row", async () => {
    http.onGet("/fulfillment/put-backs").reply(200, page([apiPutBackRow()]));
    await open();
    const user = userEvent.setup();
    await user.press(
      await screen.findByRole("button", { name: P.actionFor("TEE-BLK-M", "SO-20261010-000431") }),
    );
    expect(await screen.findByText("put-back-line")).toBeOnTheScreen();
  });
});

describe("put back one carton — load", () => {
  it("shows the load error with a retry", async () => {
    http.onGet("/fulfillment/put-backs").reply(500, { success: false, errorCode: "INTERNAL" });
    await openLine();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  it("says the line is no longer waiting when it is not in the queue", async () => {
    http.onGet("/fulfillment/put-backs").reply(200, page([]));
    await openLine();
    expect(
      await screen.findByRole("button", { name: MOBILE_LABELS.putBack.backToQueue }),
    ).toBeOnTheScreen();
  });
});

describe("put back one carton", () => {
  const open = async (row = apiPutBackRow(), permissions: readonly string[] = STAFF) => {
    http.onGet("/fulfillment/put-backs").reply(200, page([row]));
    http.onGet(new RegExp(`/warehouses/${WAREHOUSE_ID}/`)).reply(500, {});
    await openLine(permissions);
    await screen.findByLabelText(P.lpn);
    return userEvent.setup();
  };

  // Docs 07 §4.5 step 14: the whole carton, into the bin it came from by default, confirmed by its LPN
  it("puts the carton back with the scanned LPN and an idempotency key", async () => {
    http.onPost(PUT_BACK).reply(200, {});
    const user = await open();
    await user.type(screen.getByLabelText(P.lpn), LPN_1, { submitEditing: true });
    await user.press(screen.getByRole("button", { name: P.action }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      locationCode: "HN-A01-01-01-A",
      lpn: LPN_1,
    });
    expect(typeof http.history.post[0]?.headers?.["Idempotency-Key"]).toBe("string");
  });

  it("asks for the LPN before sending", async () => {
    const user = await open();
    await user.press(screen.getByRole("button", { name: P.action }));
    expect(http.history.post).toHaveLength(0);
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
  });

  // Review: web gates the action with canPutBack (fulfillment-picking:UPDATE)
  it("a reader sees the carton without the put-back action", async () => {
    await open(apiPutBackRow(), READER);
    expect(screen.queryByRole("button", { name: P.action })).toBeNull();
  });

  it("says when no bin takes the carton but the overflow area does", async () => {
    await open(apiPutBackRow({ overflowLocationCodes: ["HN-OVF-01"] }));
    expect(await screen.findByText(P.overflowHint)).toBeOnTheScreen();
  });

  it("clears a refused LPN", async () => {
    http
      .onPost(PUT_BACK)
      .reply(409, { success: false, errorCode: "PICK_ITEM_MISMATCH", message: "x" });
    const user = await open();
    await user.type(screen.getByLabelText(P.lpn), "LPN-WRONG", { submitEditing: true });
    await user.press(screen.getByRole("button", { name: P.action }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText("LPN-WRONG")).toBeNull());
  });

  it("says why when the warehouse map cannot load", async () => {
    await open();
    expect(await screen.findByText(P.locationsFallback)).toBeOnTheScreen();
  });
});
