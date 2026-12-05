import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { GOODS_RECEIPT_PERMISSIONS as GR } from "@/constants";
import { RETURN_RECEIPT_LABELS as L } from "@/constants/labels-return";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { LIST_SCREEN_TEST_ID } from "@/components/shared/ListParts";
import { SKELETON_CARD_TEST_ID } from "@/components/shared/ListSkeleton";

import { renderRoutes } from "@/test/render-route";

import { ReturnReceiptListScreen } from "../components/ReturnReceiptListScreen";

const http = new MockAdapter(api);
const LIST = "/goods-receipts/returns";
const READER = [GR.viewPage, GR.read];
const WORKER = [GR.viewPage, GR.read, GR.create, GR.update];

const row = (over: Record<string, unknown> = {}) => ({
  id: "rr-1",
  number: "GR-RET-0001",
  receiptType: "RETURN",
  status: "DRAFT",
  warehouseId: "wh-1",
  orderId: "o-1",
  shipmentId: null,
  returnRequestId: "rma-1",
  receivedAt: "2026-11-29T03:00:00Z",
  receivedBy: null,
  closedAt: null,
  cartonCount: 3,
  ...over,
});
const page = (items: object[], hasNext = false, number = 0) => ({
  items,
  page: number,
  size: 15,
  totalElements: items.length + (hasNext ? 1 : 0),
  totalPages: hasNext ? 2 : 1,
  hasNext,
  hasPrevious: number > 0,
});

const open = (permissions: readonly string[], url = "/inbound/returns") =>
  renderRoutes({ "inbound/returns/index": ReturnReceiptListScreen }, permissions, url);

beforeEach(() => http.reset());

describe("return receipt list", () => {
  it("shows card skeletons while loading", async () => {
    http.onGet(LIST).reply(() => new Promise(() => undefined));
    await open(WORKER);
    expect(screen.getAllByTestId(SKELETON_CARD_TEST_ID).length).toBeGreaterThan(0);
  });

  it("opens on Tất cả (no status filter), as on web (WF05)", async () => {
    http.onGet(LIST).reply(200, page([row()]));
    await open(WORKER);
    expect(await screen.findByText("GR-RET-0001")).toBeOnTheScreen();
    expect(http.history.get[0]?.params?.status).toBeUndefined();
    expect(screen.getByRole("tab", { name: L.tabs.all, selected: true })).toBeOnTheScreen();
  });

  it("the draft tab asks for the receipts still being received (DRAFT)", async () => {
    http.onGet(LIST).reply(200, page([row()]));
    await open(WORKER);
    await screen.findByText("GR-RET-0001");
    await userEvent.setup().press(screen.getByRole("tab", { name: L.tabs.draft }));
    expect(http.history.get.at(-1)?.params).toMatchObject({ status: ["DRAFT"] });
  });

  it("keeps the order the backend gives (changed last first), never re-sorts", async () => {
    http
      .onGet(LIST)
      .reply(
        200,
        page([
          row({ id: "rr-2", number: "GR-RET-0002", receivedAt: "2026-11-01T03:00:00Z" }),
          row({ id: "rr-1", number: "GR-RET-0001", receivedAt: "2026-11-29T03:00:00Z" }),
        ]),
      );
    await open(WORKER);
    await screen.findByText("GR-RET-0001");
    const numbers = screen.getAllByText(/^GR-RET-000[12]$/).map((node) => node.props.children);
    expect(numbers).toEqual(["GR-RET-0002", "GR-RET-0001"]);
  });

  it("says there are none yet, with the web's copy", async () => {
    http.onGet(LIST).reply(200, page([]));
    await open(WORKER, "/inbound/returns?tab=all");
    expect(await screen.findByText(L.emptyTitle)).toBeOnTheScreen();
  });

  it("shows the error screen with a retry", async () => {
    http.onGet(LIST).reply(500, { success: false, errorCode: "INTERNAL_ERROR", message: "x" });
    await open(WORKER);
    expect(await screen.findByRole("button", { name: MOBILE_LABELS.retry })).toBeOnTheScreen();
  });

  it("asks for the next page at the end of the list", async () => {
    const many = Array.from({ length: 15 }, (_, i) => row({ id: `r${i}`, number: `GR-R-${i}` }));
    http
      .onGet(LIST)
      .reply((config) =>
        config.params?.page === 1
          ? [200, page([row({ id: "last", number: "GR-R-LAST" })], false, 1)]
          : [200, page(many, true)],
      );
    await open(WORKER);
    await screen.findByText("GR-R-0");
    await fireEvent.scroll(screen.getByTestId(LIST_SCREEN_TEST_ID), {
      nativeEvent: {
        contentOffset: { x: 0, y: 2100 },
        contentSize: { width: 400, height: 3000 },
        layoutMeasurement: { width: 400, height: 900 },
      },
    });
    expect(await screen.findByText("GR-R-LAST")).toBeOnTheScreen();
  });

  // Backend phải re-check (BR-14 docs 03 §6): goods-receipts:CREATE.
  it("offers the create button only to who may create", async () => {
    http.onGet(LIST).reply(200, page([row()]));
    await open(READER);
    await screen.findByText("GR-RET-0001");
    expect(screen.queryByRole("button", { name: L.create })).toBeNull();
  });

  it("a warehouse worker gets the create button", async () => {
    http.onGet(LIST).reply(200, page([row()]));
    await open(WORKER);
    expect(await screen.findByRole("button", { name: L.create })).toBeOnTheScreen();
  });
});
