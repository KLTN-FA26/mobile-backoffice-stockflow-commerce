import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { UI_LABELS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";
import { useAppStore } from "@/lib/store/use-app-store";

import { SKELETON_CARD_TEST_ID } from "@/components/shared/ListSkeleton";

import { renderRoutes } from "@/test/render-route";

import { IDENTITIES } from "../__fixtures__/identities";
import { apiTask } from "../__fixtures__/task";
import { PickingListScreen } from "../components/PickingListScreen";

const F = UI_LABELS.fulfillment;
const http = new MockAdapter(api);
const ME = "7e1d0c2b-3a4f-4b5c-9d6e-8f7a6b5c4d3e";
const STAFF = [...IDENTITIES.warehouseStaff.permissions, WAREHOUSE_PERMISSIONS.read];
const page = (items: object[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const open = (url = "/fulfillment/picking", permissions: readonly string[] = STAFF) =>
  renderRoutes({ "fulfillment/picking/index": PickingListScreen }, permissions, url, ME);
const taskCalls = () => http.history.get.filter((r) => r.url === "/fulfillment/tasks");

beforeEach(() => {
  http.reset();
  http.onGet("/warehouses").reply(200, { items: [{ id: "wh-1", prefix: "HCM", name: "Kho HCM" }] });
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.getState().setDefaultWarehouse(ME, "wh-1");
});

describe("picking task list", () => {
  it("shows card skeletons while loading", async () => {
    http.onGet("/fulfillment/tasks").reply(() => new Promise(() => undefined));
    await open();
    expect(screen.getAllByTestId(SKELETON_CARD_TEST_ID).length).toBeGreaterThan(0);
  });

  // N9: the working warehouse scopes the list; the BE scopes the rows by permission (own tasks for staff)
  it("lists the warehouse's tasks, mine marked as Tôi", async () => {
    http
      .onGet("/fulfillment/tasks")
      .reply(200, page([apiTask({ taskNumber: "PK-0001", orderNumber: "SO-77" })]));
    await open();
    expect(await screen.findByText("PK-0001")).toBeOnTheScreen();
    expect(screen.getByText(new RegExp(F.self))).toBeOnTheScreen();
    expect(taskCalls()[0]?.params).toMatchObject({ warehouseId: "wh-1" });
    expect(screen.getByText(F.filter.scopeOwn, { exact: false })).toBeOnTheScreen();
  });

  // Review: never an unscoped request while the working warehouse is still being chosen
  it("sends nothing until the working warehouse is chosen", async () => {
    useAppStore.setState(useAppStore.getInitialState(), true);
    http.onGet("/fulfillment/tasks").reply(200, page([]));
    await open();
    await waitFor(() => expect(http.history.get.some((r) => r.url === "/warehouses")).toBe(true));
    expect(taskCalls()).toHaveLength(0);
  });

  it("offers no warehouse filter: the list is the working warehouse's", async () => {
    http.onGet("/fulfillment/tasks").reply(200, page([]));
    await open();
    await userEvent.press(await screen.findByRole("button", { name: MOBILE_LABELS.filter }));
    expect(await screen.findByText(F.filter.status)).toBeOnTheScreen();
    expect(screen.queryByText(F.filter.warehouse)).toBeNull();
    expect(screen.queryByText("Kho HCM")).toBeNull();
  });

  it("says there are no tasks, and none for a status filter", async () => {
    http.onGet("/fulfillment/tasks").reply(200, page([]));
    await open("/fulfillment/picking?status=PICKING");
    expect(await screen.findByText(MOBILE_LABELS.noResultsTitle)).toBeOnTheScreen();
    expect(taskCalls()[0]?.params).toMatchObject({ status: "PICKING" });
  });

  it("shows the load error with a retry", async () => {
    http.onGet("/fulfillment/tasks").reply(500, { success: false, errorCode: "INTERNAL" });
    await open();
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  it("says so without the read code and sends nothing", async () => {
    await open("/fulfillment/picking", ["fulfillment-pick-lists:VIEW_PAGE"]);
    expect(await screen.findByText(F.noReadDescription)).toBeOnTheScreen();
    expect(taskCalls()).toHaveLength(0);
  });
});
