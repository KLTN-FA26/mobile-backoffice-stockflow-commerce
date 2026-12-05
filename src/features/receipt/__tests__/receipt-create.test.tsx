import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  PRODUCTION_RECEIPT_LIMITS,
  RECEIPT_COUNT_FIELD_MESSAGES as M,
  RECEIPT_COUNT_LABELS,
} from "@/constants";

import { api } from "@/lib/api/client";

import { Text } from "@/components/ui";

import { renderRoutes } from "@/test/render-route";

import { apiReceipt } from "../__fixtures__/receipt";
import { RECEIPT_ROLE_PERMISSIONS as ROLES } from "../__fixtures__/roles";
import { ReceiptCreateScreen } from "../components/ReceiptCreateScreen";

const http = new MockAdapter(api);
const L = RECEIPT_COUNT_LABELS.create;

const ORDER = {
  id: "po-7",
  code: "PO-HCM-0007",
  status: "IN_PRODUCTION",
  receivingWarehouseId: "wh-1",
  sampleApprovalRequired: false,
  producerName: "Xưởng in Ánh Dương",
  lines: [{ id: "pl-1", sku: "SKU-CUP-01", cartons: 10, unitsPerCarton: 300, receivedCartons: 0 }],
};

async function openForm() {
  http.onGet("/production-orders").reply((config) => {
    const status: unknown = config.params?.status;
    return [200, { items: status === "IN_PRODUCTION" ? [ORDER] : [] }];
  });
  await renderRoutes(
    {
      "inbound/receipts/create": ReceiptCreateScreen,
      "inbound/receipts/[id]": () => <Text>detail</Text>,
    },
    ROLES.warehouseManager,
    "/inbound/receipts/create",
  );
  await screen.findByRole("header", { name: L.title });
  return userEvent.setup();
}

async function pickOrder(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByRole("button", { name: new RegExp(L.productionOrder) }));
  await user.press(await screen.findByText(ORDER.code));
}

beforeEach(() => http.reset());

describe("create a production receipt", () => {
  // BR-01 (docs 03 §6): one receipt is one production order — it must be chosen.
  it("asks for the production order before creating", async () => {
    const user = await openForm();
    await user.press(screen.getByRole("button", { name: L.submit }));
    // The web's message is the placeholder's words, so it shows twice: in the field and under it.
    await waitFor(() => expect(screen.getAllByText(M.productionOrderRequired)).toHaveLength(2));
    expect(http.history.post).toHaveLength(0);
  });

  it("refuses a note longer than the BE takes", async () => {
    const user = await openForm();
    await pickOrder(user);
    // paste, not type: typing 200+ characters one by one outruns the test timeout
    await user.paste(
      screen.getByLabelText(L.note),
      "x".repeat(PRODUCTION_RECEIPT_LIMITS.noteMax + 1),
    );
    await user.press(screen.getByRole("button", { name: L.submit }));
    expect(await screen.findByText(M.noteTooLong)).toBeOnTheScreen();
  });

  it("creates the draft for the chosen order and opens it", async () => {
    http.onPost("/goods-receipts/production").reply(200, apiReceipt({ id: "gr-new" }));
    const user = await openForm();
    await pickOrder(user);
    await user.type(screen.getByLabelText(L.deliveryNote), "DN-9");
    await user.press(screen.getByRole("button", { name: L.submit }));

    expect(await screen.findByText("detail")).toBeOnTheScreen();
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      productionOrderId: ORDER.id,
      deliveryNote: "DN-9",
    });
  });

  // BR-15 (docs 03 §6): the BE refuses an order that cannot receive; the reason shows on the form.
  // Web 05/12: for this code the form shows the BE's own localized reason (it names why: unopened sample, not sent, full, ended).
  it("shows the BE's refusal on the form, in Vietnamese", async () => {
    http.onPost("/goods-receipts/production").reply(409, {
      success: false,
      errorCode: "PRODUCTION_ORDER_NOT_RECEIVABLE",
      message: "Đơn sản xuất chưa gửi nên chưa nhận được hàng.",
    });
    const user = await openForm();
    await pickOrder(user);
    await user.press(screen.getByRole("button", { name: L.submit }));

    await waitFor(() =>
      expect(screen.getByText("Đơn sản xuất chưa gửi nên chưa nhận được hàng.")).toBeOnTheScreen(),
    );
  });

  // Review finding: the latched submit stayed locked after a validation error with no request.
  it("can create after fixing a validation error (the button is not left locked)", async () => {
    http.onPost("/goods-receipts/production").reply(200, apiReceipt({ id: "gr-new" }));
    const user = await openForm();
    await user.press(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(screen.getAllByText(M.productionOrderRequired)).toHaveLength(2));

    await pickOrder(user);
    await user.press(screen.getByRole("button", { name: L.submit }));

    await waitFor(() => expect(http.history.post).toHaveLength(1));
  });
});
