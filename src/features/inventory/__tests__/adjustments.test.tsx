import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { INVENTORY_PERMISSIONS as P } from "@/constants";
import {
  INVENTORY_LABELS as L,
  INVENTORY_MESSAGES,
  STOCK_ADJUSTMENT_DIRECTION_LABELS,
  STOCK_ADJUSTMENT_REASON_LABELS,
} from "@/constants/inventory";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { Text } from "@/components/ui";

import { renderRoutes } from "@/test/render-route";

import { AdjustmentCreateScreen } from "../components/AdjustmentCreateScreen";
import { AdjustmentDetailScreen } from "../components/AdjustmentDetailScreen";
import { AdjustmentListScreen } from "../components/AdjustmentListScreen";

const http = new MockAdapter(api);
const ID = "6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const OTHER_USER = "7f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const READER = [P.adjustmentViewPage, P.adjustmentRead];
const REQUESTER = [...READER, P.stockUpdate];
const APPROVER = [...READER, P.adjustmentApprove];
const adjustment = (over: Record<string, unknown> = {}) => ({
  adjustmentId: ID,
  number: "ADJ-0001",
  locationCode: "HCM-A01",
  sku: "SKU-1",
  lotNumber: null,
  direction: "WRITE_OFF",
  nominalQty: 12,
  reason: "DAMAGED",
  status: "PENDING_APPROVAL",
  requestedBy: OTHER_USER,
  requestedAt: "2026-11-30T03:00:00Z",
  version: 0,
  ...over,
});
const page = (items: object[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const DETAIL = `/inventory/adjustments/${ID}`;

function DetailRoute() {
  return <AdjustmentDetailScreen id={ID} />;
}
function DetailStub() {
  return <Text>adjustment-detail</Text>;
}

beforeEach(() => http.reset());

describe("adjustment list", () => {
  const open = (permissions: readonly string[], url = "/warehouse/inventory/adjustments") =>
    renderRoutes(
      { "warehouse/inventory/adjustments/index": AdjustmentListScreen },
      permissions,
      url,
    );

  it("lists adjustments with the signed whole-carton delta and status", async () => {
    http.onGet("/inventory/adjustments").reply(200, page([adjustment()]));
    await open(READER);
    expect(await screen.findByText("ADJ-0001")).toBeOnTheScreen();
    expect(screen.getByText(L.cartonWholeDelta("−", 12), { exact: false })).toBeOnTheScreen();
  });

  it("says there are none yet, and filters from the route", async () => {
    http.onGet("/inventory/adjustments").reply(200, page([]));
    await open(READER);
    expect(await screen.findByText(L.noAdjustments)).toBeOnTheScreen();
  });

  it("says nothing matches the status filter", async () => {
    http.onGet("/inventory/adjustments").reply(200, page([]));
    await open(READER, "/warehouse/inventory/adjustments?status=POSTED");
    expect(await screen.findByText(MOBILE_LABELS.noResultsTitle)).toBeOnTheScreen();
    expect(http.history.get[0]?.params).toMatchObject({ status: "POSTED" });
  });

  // Backend phải re-check (inventory-stock-items:UPDATE)
  it("offers the create button only with the update code", async () => {
    http.onGet("/inventory/adjustments").reply(200, page([adjustment()]));
    await open(READER);
    await screen.findByText("ADJ-0001");
    expect(screen.queryByRole("button", { name: L.createAdjustment })).toBeNull();
  });

  it("a requester gets the create button", async () => {
    http.onGet("/inventory/adjustments").reply(200, page([adjustment()]));
    await open(REQUESTER);
    expect(await screen.findByRole("button", { name: L.createAdjustment })).toBeOnTheScreen();
  });

  it("says so without the read codes", async () => {
    await open([P.adjustmentViewPage]);
    expect(await screen.findByText(L.denied)).toBeOnTheScreen();
  });
});

describe("adjustment detail", () => {
  const ME = "8f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";
  const open = async (over: Record<string, unknown>, permissions: readonly string[]) => {
    http.onGet(DETAIL).reply(200, adjustment(over));
    await renderRoutes(
      { [`warehouse/inventory/adjustments/${ID}`]: DetailRoute },
      permissions,
      `/warehouse/inventory/adjustments/${ID}`,
      ME,
    );
    await screen.findByRole("header", { name: "ADJ-0001" });
    return userEvent.setup();
  };

  // Docs 20 §5.3: only the requester withdraws, only someone else with APPROVE decides
  it("the requester may withdraw, not decide", async () => {
    http
      .onPost(`${DETAIL}/withdrawal`)
      .reply(200, adjustment({ status: "WITHDRAWN", requestedBy: ME }));
    const user = await open({ requestedBy: ME }, [...REQUESTER, P.adjustmentApprove]);
    expect(screen.queryByRole("button", { name: L.approve })).toBeNull();
    await user.press(screen.getByRole("button", { name: L.withdraw }));
    await user.press(await screen.findByRole("button", { name: L.withdraw }));
    await waitFor(() =>
      expect(http.history.post.map((r) => r.url)).toEqual([`${DETAIL}/withdrawal`]),
    );
  });

  it("an approver rejects with a reason", async () => {
    http.onPost(`${DETAIL}/rejection`).reply(200, adjustment({ status: "REJECTED" }));
    const user = await open({}, APPROVER);
    expect(screen.getByRole("button", { name: L.approve })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: L.reject }));
    await user.type(await screen.findByLabelText(L.rejectionReason), "Sai thùng");
    // The sheet hides the screen behind it: the only "Từ chối" left is the sheet's
    await user.press(screen.getByRole("button", { name: L.reject }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ reason: "Sai thùng" });
  });

  it("a reader sees no action", async () => {
    await open({}, READER);
    expect(screen.queryByRole("button", { name: L.approve })).toBeNull();
    expect(screen.queryByRole("button", { name: L.withdraw })).toBeNull();
  });

  it.each(["POSTED", "REJECTED", "WITHDRAWN"])("a %s adjustment has no action", async (status) => {
    await open({ status }, [...REQUESTER, P.adjustmentApprove]);
    expect(screen.queryByRole("button", { name: L.approve })).toBeNull();
    expect(screen.queryByRole("button", { name: L.withdraw })).toBeNull();
  });
});

describe("adjustment create", () => {
  const open = async () => {
    await renderRoutes(
      {
        "warehouse/inventory/adjustments/create": AdjustmentCreateScreen,
        "warehouse/inventory/adjustments/[id]": DetailStub,
      },
      REQUESTER,
      "/warehouse/inventory/adjustments/create",
    );
    await screen.findByRole("header", { name: L.createAdjustment });
    return userEvent.setup();
  };
  const choose = async (
    user: ReturnType<typeof userEvent.setup>,
    field: string,
    option: string,
  ) => {
    await user.press(screen.getByRole("button", { name: new RegExp(field) }));
    await user.press(await screen.findByText(option));
  };

  // Docs 20 BR-04: the reason OTHER needs a note
  it("asks for a note with the reason OTHER", async () => {
    const user = await open();
    await user.type(screen.getByLabelText(L.lpn), "LPN-1", { submitEditing: true });
    await choose(user, L.direction, STOCK_ADJUSTMENT_DIRECTION_LABELS.WRITE_OFF);
    await choose(user, L.adjustmentReason, STOCK_ADJUSTMENT_REASON_LABELS.OTHER);
    await user.press(screen.getByRole("button", { name: L.submitAdjustment }));
    expect(await screen.findByText(INVENTORY_MESSAGES.otherNote)).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("sends one carton and opens the new adjustment", async () => {
    http.onPost("/inventory/adjustments").reply(200, adjustment());
    const user = await open();
    await user.type(screen.getByLabelText(L.lpn), "lpn-1", { submitEditing: true });
    await choose(user, L.direction, STOCK_ADJUSTMENT_DIRECTION_LABELS.WRITE_OFF);
    await choose(user, L.adjustmentReason, STOCK_ADJUSTMENT_REASON_LABELS.DAMAGED);
    await user.press(screen.getByRole("button", { name: L.submitAdjustment }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      lpn: "LPN-1",
      direction: "WRITE_OFF",
      reason: "DAMAGED",
    });
    expect(await screen.findByText("adjustment-detail")).toBeOnTheScreen();
  });

  it("puts the BE field error on its field", async () => {
    http.onPost("/inventory/adjustments").reply(422, {
      success: false,
      errorCode: "VALIDATION_FAILED",
      message: "x",
      fieldErrors: [{ field: "lpn", message: "Không có thùng này" }],
    });
    const user = await open();
    await user.type(screen.getByLabelText(L.lpn), "LPN-X", { submitEditing: true });
    await choose(user, L.direction, STOCK_ADJUSTMENT_DIRECTION_LABELS.WRITE_OFF);
    await choose(user, L.adjustmentReason, STOCK_ADJUSTMENT_REASON_LABELS.DAMAGED);
    await user.press(screen.getByRole("button", { name: L.submitAdjustment }));
    expect(await screen.findByText("Không có thùng này")).toBeOnTheScreen();
  });
});
