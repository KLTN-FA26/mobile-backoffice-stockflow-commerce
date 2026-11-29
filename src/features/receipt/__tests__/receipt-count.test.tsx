import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  WAREHOUSE_LOCATION_PERMISSIONS,
  RECEIPT_COUNT_FIELD_MESSAGES as M,
  RECEIPT_COUNT_LABELS,
  RECEIPT_ERROR_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { api } from "@/lib/api/client";

import { Text } from "@/components/ui";

import { HCM_ID, PRODUCTION_ORDER_ID, apiReceipt } from "../__fixtures__/receipt";
import { renderReceiptRoute } from "../__fixtures__/render-route";
import { RECEIPT_ROLE_PERMISSIONS as ROLES } from "../__fixtures__/roles";
import { ReceiptCountScreen } from "../components/ReceiptCountScreen";

const http = new MockAdapter(api);
const C = RECEIPT_COUNT_LABELS.count;
const ID = apiReceipt().id;
const SKU = "SKU-CUP-01";
// The count needs the warehouse layout to offer receiving areas (warehouse-locations:READ).
const MANAGER = [...ROLES.warehouseManager, WAREHOUSE_LOCATION_PERMISSIONS.read];
const AREA = { code: "RCV01", locationCode: "HCM-RCV01", type: "RECEIVING", name: "Khu nhận 1" };

function serve(areas: object[] = [AREA], { reloadFails = false } = {}) {
  if (reloadFails) {
    http
      .onGet(`/goods-receipts/${ID}`)
      .replyOnce(200, apiReceipt({ lines: [] }))
      .onGet(`/goods-receipts/${ID}`)
      .reply(500, { success: false, errorCode: "INTERNAL_ERROR", message: "x" });
  } else {
    http.onGet(`/goods-receipts/${ID}`).reply(200, apiReceipt({ lines: [] }));
  }
  http.onGet(`/production-orders/${PRODUCTION_ORDER_ID}`).reply(200, {
    id: PRODUCTION_ORDER_ID,
    code: "PO-HCM-0007",
    status: "IN_PRODUCTION",
    receivingWarehouseId: HCM_ID,
    sampleApprovalRequired: false,
    lines: [{ id: "pl-1", sku: SKU, cartons: 10, unitsPerCarton: 300, receivedCartons: 4 }],
  });
  http.onGet(`/warehouses/${HCM_ID}/layout`).reply(200, { areas });
}

async function openCount(permissions: readonly string[] = MANAGER) {
  await renderReceiptRoute(
    {
      "inbound/receipts/[id]/count": () => <ReceiptCountScreen id={ID} />,
      "inbound/receipts/[id]": () => <Text>detail</Text>,
    },
    permissions,
    `/inbound/receipts/${ID}/count`,
  );
  await screen.findByText(SKU);
  return userEvent.setup();
}

const addCarton = (user: ReturnType<typeof userEvent.setup>) =>
  user.press(screen.getByRole("button", { name: MOBILE_LABELS.increase(C.newCartonsAria(SKU)) }));

beforeEach(() => http.reset());

describe("count a receipt by carton", () => {
  // BR-02 (docs 03 §6): never more cartons than the order line still has open (10 ordered, 4 received).
  it("stops adding cartons at what the order line still has open", async () => {
    serve();
    const user = await openCount();
    for (let i = 0; i < 7; i += 1) await addCarton(user);
    expect(screen.getByText(C.countedOfOpen(6, 6))).toBeOnTheScreen();
  });

  // BR-12 (docs 03 §6): a receipt line has at least one carton; saving nothing is refused.
  it("refuses to save a count with no carton", async () => {
    serve();
    const user = await openCount();
    await user.press(screen.getByRole("button", { name: C.save }));
    expect(await screen.findByText(M.nothingCounted)).toBeOnTheScreen();
    expect(http.history.put).toHaveLength(0);
  });

  // Docs 03 §3 Input: the receiving area is required on each counted line.
  it("asks for the receiving area when the warehouse has more than one", async () => {
    serve([AREA, { ...AREA, code: "RCV02", locationCode: "HCM-RCV02" }]);
    const user = await openCount();
    await addCarton(user);
    await user.press(screen.getByRole("button", { name: C.save }));
    expect(await screen.findByText(M.locationRequired)).toBeOnTheScreen();
  });

  it("saves the whole count (new cartons without LPN) and goes back to the receipt", async () => {
    serve();
    http.onPut(`/goods-receipts/${ID}/lines`).reply(200, apiReceipt());
    const user = await openCount();
    await addCarton(user);
    await addCarton(user);
    await user.press(screen.getByRole("button", { name: C.save }));

    expect(await screen.findByText("detail")).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.put[0]?.data))).toEqual({
      lines: [{ productionOrderLineId: "pl-1", locationCode: "HCM-RCV01", packages: [{}, {}] }],
    });
  });

  it("puts the BE's field error on the line it is about", async () => {
    serve();
    http.onPut(`/goods-receipts/${ID}/lines`).reply(400, {
      success: false,
      errorCode: "VALIDATION_FAILED",
      message: "invalid",
      fieldErrors: [{ field: "lines[0].locationCode", code: "VALIDATION_FAILED", message: "bad" }],
    });
    const user = await openCount();
    await addCarton(user);
    await user.press(screen.getByRole("button", { name: C.save }));

    await waitFor(() =>
      expect(screen.getAllByText(RECEIPT_ERROR_MESSAGES.VALIDATION_FAILED).length).toBeGreaterThan(
        0,
      ),
    );
  });

  it("asks before leaving with unsaved cartons", async () => {
    serve();
    const user = await openCount();
    await addCarton(user);
    await user.press(screen.getByRole("button", { name: MOBILE_LABELS.cancel }));
    // The sheet's title and its confirm button both read "Bỏ thay đổi"; the form is still there.
    expect(await screen.findAllByText(C.discard)).toHaveLength(2);
    expect(screen.queryByText("detail")).toBeNull();
  });

  it("says why no receiving area can be chosen when the warehouse layout may not be read", async () => {
    serve();
    await openCount(ROLES.warehouseManager);
    expect(screen.getByText(C.noLocationRead)).toBeOnTheScreen();
  });

  // Review finding: the latched save stayed locked after a validation error with no request.
  it("can save after fixing a validation error (the button is not left locked)", async () => {
    serve();
    http.onPut(`/goods-receipts/${ID}/lines`).reply(200, apiReceipt());
    const user = await openCount();
    await user.press(screen.getByRole("button", { name: C.save }));
    expect(await screen.findByText(M.nothingCounted)).toBeOnTheScreen();

    await addCarton(user);
    await user.press(screen.getByRole("button", { name: C.save }));

    await waitFor(() => expect(http.history.put).toHaveLength(1));
  });

  // Review finding: the header back (and swipe / hardware back) dropped unsaved cartons silently.
  it("asks before the header back drops unsaved cartons", async () => {
    serve();
    const user = await openCount();
    await addCarton(user);
    await user.press(screen.getByRole("button", { name: UI_LABELS.shell.navBack }));
    expect(await screen.findAllByText(C.discard)).toHaveLength(2);
    expect(screen.queryByText("detail")).toBeNull();
  });

  it("leaves at once when nothing changed", async () => {
    serve();
    const user = await openCount();
    await user.press(screen.getByRole("button", { name: UI_LABELS.shell.navBack }));
    expect(await screen.findByText("detail")).toBeOnTheScreen();
  });

  // Review finding: a failed reload (here after a stale save) swapped the form for an error screen.
  it("keeps the form and its cartons when a reload of the receipt fails", async () => {
    serve([AREA], { reloadFails: true });
    http.onPut(`/goods-receipts/${ID}/lines`).reply(409, {
      success: false,
      errorCode: "INVALID_RECEIPT_TRANSITION",
      message: "stale",
    });
    const user = await openCount();
    await addCarton(user);
    await user.press(screen.getByRole("button", { name: C.save }));

    await waitFor(() =>
      expect(http.history.get.filter((r) => r.url === `/goods-receipts/${ID}`)).toHaveLength(2),
    );
    expect(screen.getByText(SKU)).toBeOnTheScreen();
    expect(screen.getByText(C.countedOfOpen(1, 6))).toBeOnTheScreen();
  });
});
