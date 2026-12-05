import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import { RECEIPT_CARTON_LABELS, RECEIPT_COUNT_LABELS, UI_LABELS } from "@/constants";
import { RECEIPT_MOBILE_LABELS } from "@/constants/mobile";
import { RECEIPT_COUNT_MOBILE_LABELS as RC } from "@/constants/mobile/receipt-count";

import { api } from "@/lib/api/client";

import { renderRoutes } from "@/test/render-route";

import { apiLine, apiReceipt, cartonLine, cartonPackage } from "../__fixtures__/receipt";
import { RECEIPT_ROLE_PERMISSIONS as ROLES } from "../__fixtures__/roles";
import { ReceiptDetailScreen } from "../components/ReceiptDetailScreen";

import type { GoodsReceiptApiDto } from "../types";

jest.mock("../carton-api", () => ({
  printCartonLabels: jest.fn(async () => ({ uri: "file:///cache/l.pdf", fileName: "l.pdf" })),
  openCartonLabels: jest.fn(async () => undefined),
}));

const http = new MockAdapter(api);
const ID = apiReceipt().id;
const DETAIL = `/goods-receipts/${ID}`;
const A = UI_LABELS.receipt.action;

async function open(receipt: Partial<GoodsReceiptApiDto>, permissions: readonly string[]) {
  http.onGet(DETAIL).reply(200, apiReceipt(receipt));
  const view = await renderRoutes(
    { "inbound/receipts/[id]": () => <ReceiptDetailScreen id={ID} /> },
    permissions,
    `/inbound/receipts/${ID}`,
  );
  await screen.findByRole("header", { name: apiReceipt(receipt).number });
  return view;
}

const button = (name: string) => screen.queryByRole("button", { name });

beforeEach(() => http.reset());

describe("receipt detail", () => {
  it("shows the receipt: number in the header, status, production order and its lines", async () => {
    await open({ lines: [apiLine({ sku: "SKU-CUP-01" })] }, ROLES.reader);
    // The production order code shows twice: as the order and as the line's lot (BR-03 docs 03 §6).
    expect(screen.getAllByText("PO-HCM-0007")).toHaveLength(2);
    expect(screen.getByText("SKU-CUP-01")).toBeOnTheScreen();
  });

  // Backend phải re-check (BR-05 docs 03 §6) — buttons are UI-only gating.
  // Owner, 2026-11-30: the summary leads with the cartons received; a long LPN list folds to six
  it("leads the summary with the cartons received and folds a long LPN list", async () => {
    const packages = Array.from({ length: 27 }, (_, index) =>
      cartonPackage({
        id: `c0000000-0000-4000-8000-0000000000${String(index + 10)}`,
        lpn: `LPN-20261129-0000${String(index + 10)}`,
      }),
    );
    await open({ lines: [cartonLine({ packages, quantity: 27_000 })] }, ROLES.reader);

    expect(screen.getByText(RECEIPT_MOBILE_LABELS.cartonsReceived(27))).toBeOnTheScreen();
    // The shared prefix once, each carton by what tells it apart (its full LPN still read aloud)
    expect(screen.getByText(RECEIPT_MOBILE_LABELS.lpnPrefix("LPN-20261129-"))).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^LPN-20261129-/)).toHaveLength(6);

    await userEvent.press(
      screen.getByRole("button", { name: RECEIPT_MOBILE_LABELS.showMoreCartons(21) }),
    );
    expect(screen.getAllByLabelText(/^LPN-20261129-/)).toHaveLength(27);
  });

  it("a reader sees the receipt but no action, and is told why", async () => {
    await open({ lines: [apiLine()] }, ROLES.reader);
    expect(button(A.confirm)).toBeNull();
    expect(button(A.cancel)).toBeNull();
    expect(screen.getByText(UI_LABELS.receipt.noActions.viewOnly)).toBeOnTheScreen();
  });

  it("warehouse staff confirm and cancel a draft; counting is locked with the web's reason", async () => {
    await open({ lines: [apiLine()] }, ROLES.warehouseStaff);
    expect(button(A.confirm)).toBeEnabled();
    expect(button(A.cancel)).toBeOnTheScreen();
    expect(button(RC.countButton)).toBeDisabled();
    expect(
      screen.getByText(RECEIPT_COUNT_LABELS.noProductionRead, { exact: false }),
    ).toBeOnTheScreen();
  });

  it("a warehouse manager can open the count", async () => {
    await open({ lines: [apiLine()] }, ROLES.warehouseManager);
    expect(button(RC.countButton)).toBeEnabled();
  });

  // Owner, 2026-12-06: while the receipt waits for counting, "Kiểm đếm" is the green next step; counted, it is plain again.
  // NativeWind leaves classes unresolved under Jest: the `positive` token's class is what makes it green.
  const isGreen = () => String(button(RC.countButton)?.props.className).includes("bg-positive");

  it("makes counting the green next step while no line is counted", async () => {
    await open({ lines: [] }, ROLES.warehouseManager);
    expect(isGreen()).toBe(true);
  });

  it("leaves counting plain once a line is counted", async () => {
    await open({ lines: [apiLine()] }, ROLES.warehouseManager);
    expect(isGreen()).toBe(false);
  });

  it("a draft with no counted line cannot be confirmed yet, and says so", async () => {
    await open({ lines: [] }, ROLES.warehouseStaff);
    expect(button(A.confirm)).toBeDisabled();
    expect(
      screen.getByText(UI_LABELS.receipt.disabledReason.noLines, { exact: false }),
    ).toBeOnTheScreen();
  });

  it.each(["CLOSED", "CANCELLED"] as const)(
    "a %s receipt offers no action at all",
    async (status) => {
      await open({ status, lines: [apiLine()] }, ROLES.warehouseManager);
      expect(button(A.confirm)).toBeNull();
      expect(button(A.cancel)).toBeNull();
      expect(button(RC.countButton)).toBeNull();
    },
  );

  it("cancelling asks first, then cancels once", async () => {
    http.onPost(`${DETAIL}/cancellation`).reply(200, apiReceipt({ status: "CANCELLED" }));
    await open({ lines: [apiLine()] }, ROLES.warehouseStaff);
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: A.cancel }));
    const sheet = await screen.findByText(UI_LABELS.receipt.confirmDialog.cancelTitle);
    expect(sheet).toBeOnTheScreen();
    // The screen behind the open sheet is hidden from queries, so this is the sheet's button.
    await user.press(screen.getByRole("button", { name: A.cancel }));

    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(http.history.post[0]?.url).toBe(`${DETAIL}/cancellation`);
  });

  // In ấn chỉ xem (D4); STOCK_PACKAGE_PERMISSIONS.create — Backend phải re-check.
  it("staff who may print labels open the line's label PDF; a reader has no such button", async () => {
    const { printCartonLabels, openCartonLabels } = jest.requireMock<{
      printCartonLabels: jest.Mock;
      openCartonLabels: jest.Mock;
    }>("../carton-api");
    await open({ lines: [cartonLine()] }, ROLES.warehouseStaff);
    await userEvent
      .setup()
      .press(screen.getByRole("button", { name: RECEIPT_CARTON_LABELS.printLine }));
    await waitFor(() => expect(openCartonLabels).toHaveBeenCalledTimes(1));
    expect(printCartonLabels.mock.calls[0]?.[0]).toEqual({
      receiptLineId: cartonLine().id,
      format: "A4_SHEET",
    });
  });

  it("a reader does not get the label button", async () => {
    await open({ lines: [cartonLine()] }, ROLES.reader);
    expect(button(RECEIPT_CARTON_LABELS.printLine)).toBeNull();
  });

  // Review finding: the web gate `canPrintCartonLabels` — only lines with live cartons print.
  it("offers no label button when no carton of the line is live (all lost)", async () => {
    const voided = cartonLine({ packages: [cartonPackage({ status: "LOST" })] });
    await open({ lines: [voided] }, ROLES.warehouseStaff);
    expect(button(RECEIPT_CARTON_LABELS.printLine)).toBeNull();
  });

  // Review finding: with both buttons locked, only the confirm reason showed.
  it("says why both confirm and count are locked when both are", async () => {
    await open({ lines: [] }, ROLES.warehouseStaff);
    expect(
      screen.getByText(UI_LABELS.receipt.disabledReason.noLines, { exact: false }),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(RECEIPT_COUNT_LABELS.noProductionRead, { exact: false }),
    ).toBeOnTheScreen();
  });
});
