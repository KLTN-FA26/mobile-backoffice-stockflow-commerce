import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  PUTAWAY_LABELS as L,
  PUTAWAY_TASK_PERMISSIONS as P,
  PUTAWAY_TRIP_LABELS as TL,
  PUTAWAY_TRIP_PERMISSIONS as TP,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { SKELETON_CARD_TEST_ID } from "@/components/shared/ListSkeleton";
import { Text } from "@/components/ui";

import { renderRoutes } from "@/test/render-route";

import { PutawayListScreen } from "../components/PutawayListScreen";

import { task } from "./fixtures";

const http = new MockAdapter(api);
const WORKER = [P.viewPage, P.read, P.update, TP.viewPage, TP.read, WAREHOUSE_PERMISSIONS.read];
const page = (items: object[], total = items.length) => ({
  items,
  page: 0,
  size: 200,
  totalElements: total,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const WAREHOUSES = {
  items: [
    { id: "wh-1", prefix: "HCM", name: "Kho HCM" },
    { id: "wh-2", prefix: "HN", name: "Kho HN" },
  ],
};

function TaskStub() {
  return <Text>task-screen</Text>;
}

async function open(url = "/inbound/putaway", permissions: readonly string[] = WORKER) {
  await renderRoutes(
    { "inbound/putaway/index": PutawayListScreen, "inbound/putaway/[taskId]": TaskStub },
    permissions,
    url,
  );
  return userEvent.setup();
}

type JsonNode = string | { children: JsonNode[] | null } | JsonNode[] | null;
/** The rendered texts in the order a reader meets them (host tree, children only). */
function readingOrder(node: JsonNode): string[] {
  if (node === null) return [];
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) return node.flatMap(readingOrder);
  return (node.children ?? []).flatMap(readingOrder);
}

beforeEach(() => {
  http.reset();
  http.onGet("/warehouses").reply(200, WAREHOUSES);
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse("u-1", "wh-1");
});

describe("putaway task list", () => {
  it("shows card skeletons while loading", async () => {
    http.onGet("/putaway-tasks").reply(() => new Promise(() => undefined));
    await open();
    expect(screen.getAllByTestId(SKELETON_CARD_TEST_ID).length).toBeGreaterThan(0);
  });

  // N9: the working warehouse scopes the list; never sent as X-Warehouse-Id
  it("lists the working warehouse's cartons sorted by LPN", async () => {
    http
      .onGet("/putaway-tasks")
      .reply(200, page([task({ id: "b", lpn: "LPN-2" }), task({ id: "a", lpn: "LPN-1" })]));
    await open();
    expect(await screen.findByText("LPN-1")).toBeOnTheScreen();
    expect(http.history.get.find((r) => r.url === "/putaway-tasks")?.params).toEqual({
      page: 0,
      size: 200,
      warehouseId: "wh-1",
    });
    expect(http.history.get[0]?.headers?.["X-Warehouse-Id"]).toBeUndefined();
    const lpns = screen.getAllByText(/^LPN-\d$/).map((node) => node.props.children);
    expect(lpns).toEqual(["LPN-1", "LPN-2"]);
  });

  it("has no warehouse picker: the working warehouse is chosen after sign-in", async () => {
    http.onGet("/putaway-tasks").reply(200, page([task({ id: "a", lpn: "LPN-1" })]));
    await open();
    expect(await screen.findByText("LPN-1")).toBeOnTheScreen();
    expect(screen.queryByText(MOBILE_LABELS.putaway.warehouse)).toBeNull();
  });

  it("loads nothing without a working warehouse", async () => {
    useAppStore.setState(useAppStore.getInitialState(), true);
    await open();
    await waitFor(() => expect(http.history.get.some((r) => r.url === "/warehouses")).toBe(true));
    expect(http.history.get.some((r) => r.url === "/putaway-tasks")).toBe(false);
  });

  // Review: without the warehouse list no choice is possible — say so instead of an endless loading bar
  it("says the warehouse list is not readable when none is chosen", async () => {
    useAppStore.setState(useAppStore.getInitialState(), true);
    await open("/inbound/putaway", [P.viewPage, P.read]);
    expect(await screen.findByText(MOBILE_LABELS.putaway.noWarehouseAccess)).toBeOnTheScreen();
  });

  it("says no carton waits when the warehouse has none", async () => {
    http.onGet("/putaway-tasks").reply(200, page([]));
    await open();
    expect(await screen.findByText(L.empty.none.title)).toBeOnTheScreen();
  });

  it("filters on the loaded rows and says when nothing matches", async () => {
    http.onGet("/putaway-tasks").reply(200, page([task()]));
    await open("/inbound/putaway?q=ZZZ");
    expect(await screen.findByText(L.empty.noMatch.title)).toBeOnTheScreen();
    expect(http.history.get.find((r) => r.url === "/putaway-tasks")?.params).not.toHaveProperty(
      "q",
    );
  });

  it("shows the load error with a retry", async () => {
    http
      .onGet("/putaway-tasks")
      .reply(500, { success: false, errorCode: "INTERNAL", message: "x" });
    await open();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  it("opens the carton whose LPN is scanned", async () => {
    http.onGet("/putaway-tasks").reply(200, page([task({ id: "t-9", lpn: "LPN-9" })]));
    const user = await open();
    await screen.findByText("LPN-9");
    await user.type(screen.getByLabelText(L.scanLabel), "lpn-9", { submitEditing: true });
    expect(await screen.findByText("task-screen")).toBeOnTheScreen();
  });

  it("says a scanned LPN is not in the list", async () => {
    http.onGet("/putaway-tasks").reply(200, page([task()]));
    const user = await open();
    await screen.findByText(task().lpn ?? "");
    await user.type(screen.getByLabelText(L.scanLabel), "LPN-X", { submitEditing: true });
    expect(await screen.findByText(L.scanNotFound("LPN-X"))).toBeOnTheScreen();
  });

  it("offers the trip only with the trip permission", async () => {
    http.onGet("/putaway-tasks").reply(200, page([task()]));
    await open();
    await waitFor(() => expect(screen.getByRole("button", { name: TL.myTrip })).toBeOnTheScreen());
  });

  // Owner, 2026-11-30: trips are the main way in, one carton at a time stays below (docs 05 §4.5: both side by side)
  it("leads with the trip, one carton at a time below it", async () => {
    http.onGet("/putaway-tasks").reply(200, page([task()]));
    await open();
    await screen.findByRole("button", { name: TL.myTrip });
    expect(screen.getByText(MOBILE_LABELS.putaway.tripHint)).toBeOnTheScreen();
    // Reading order on screen: the trip button, then the one-carton heading, then its scan field
    const texts = readingOrder(screen.toJSON());
    const at = (text: string) => texts.indexOf(text);
    expect(at(TL.myTrip)).toBeGreaterThan(-1);
    expect(at(TL.myTrip)).toBeLessThan(at(MOBILE_LABELS.putaway.oneCarton));
    expect(at(MOBILE_LABELS.putaway.oneCarton)).toBeLessThan(at(L.scanLabel));
  });

  it("hides the trip entry without the trip permission", async () => {
    http.onGet("/putaway-tasks").reply(200, page([task()]));
    await open("/inbound/putaway", [P.viewPage, P.read, WAREHOUSE_PERMISSIONS.read]);
    await screen.findByText(task().lpn ?? "");
    expect(screen.queryByRole("button", { name: TL.myTrip })).toBeNull();
    expect(screen.queryByText(MOBILE_LABELS.putaway.oneCarton)).toBeNull();
  });
});
