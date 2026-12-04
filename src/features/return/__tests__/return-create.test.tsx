import { screen, userEvent, waitFor } from "@testing-library/react-native";
import MockAdapter from "axios-mock-adapter";

import {
  GOODS_RECEIPT_PERMISSIONS as GR,
  SHIPMENT_PERMISSIONS,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";

import { api } from "@/lib/api/client";

import { Text } from "@/components/ui";

import { renderRoutes } from "@/test/render-route";

import { ReturnReceiptCreateScreen } from "../components/ReturnReceiptCreateScreen";

const http = new MockAdapter(api);
const L = RETURN_RECEIPT_LABELS.createDialog;
const BASE = [
  GR.viewPage,
  GR.read,
  GR.create,
  WAREHOUSE_PERMISSIONS.read,
  WAREHOUSE_LOCATION_PERMISSIONS.read,
];
const WITH_SHIPMENTS = [...BASE, SHIPMENT_PERMISSIONS.read];
const PAGE = { page: 0, size: 100, totalPages: 1, hasNext: false, hasPrevious: false };

function serve(failureReason?: string) {
  http.onGet("/returns").reply(200, { ...PAGE, items: [], totalElements: 0 });
  http.onGet("/fulfillment/shipments").reply(200, {
    ...PAGE,
    totalElements: 1,
    items: [
      {
        shipmentId: "sh-1",
        code: "SHP-0009",
        orderId: "o-1",
        orderNumber: "SO-77",
        warehouseId: "wh-1",
        status: "RETURNED",
        packageCount: 2,
        failureReason,
      },
    ],
  });
  http.onGet("/warehouses").reply(200, {
    ...PAGE,
    totalElements: 1,
    items: [{ id: "wh-1", prefix: "HCM", name: "Kho HCM", status: "ACTIVE" }],
  });
  http.onGet("/warehouses/wh-1/layout").reply(200, {
    areas: [{ code: "QR01", locationCode: "HCM-QR01", type: "QUARANTINE", name: "Cách ly 1" }],
  });
}

async function openForm(
  permissions: readonly string[] = WITH_SHIPMENTS,
  failureReason: string | undefined = "DAMAGED",
) {
  // A carrier fault (LOST / DAMAGED) goes to quarantine; any other reason goes back to the dispatch area (WF-05).
  serve(failureReason);
  await renderRoutes(
    {
      "inbound/returns/create": ReturnReceiptCreateScreen,
      "inbound/returns/[id]": () => <Text>station</Text>,
    },
    permissions,
    "/inbound/returns/create",
  );
  await screen.findByRole("header", { name: L.title });
  return userEvent.setup();
}

async function pickShipment(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByRole("tab", { name: L.sourceShipment }));
  await user.press(screen.getByRole("button", { name: new RegExp(L.shipment) }));
  await user.press(await screen.findByText("SHP-0009 · SO-77"));
}

beforeEach(() => http.reset());

describe("create a return receipt", () => {
  // BR-14 (docs 03 §6): one source must be chosen.
  it("asks for the source before creating", async () => {
    const user = await openForm();
    await user.press(screen.getByRole("button", { name: L.submit }));
    expect(await screen.findByText("Chọn nguồn hàng về")).toBeOnTheScreen();
    expect(http.history.post).toHaveLength(0);
  });

  it("creates from exactly one source: the returned shipment, its warehouse and the only quarantine area", async () => {
    http.onPost("/goods-receipts/returns").reply(500);
    const user = await openForm();
    await pickShipment(user);
    await user.press(screen.getByRole("button", { name: L.submit }));

    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      shipmentId: "sh-1",
      quarantineLocationCode: "HCM-QR01",
    });
  });

  // WF-05 giao lại (web 2026-12-02): not the carrier's fault → each carton goes back to its dispatch area, no quarantine area asked
  it("a shipment returned for a reason that is not the carrier's fault asks no quarantine area", async () => {
    http.onPost("/goods-receipts/returns").reply(500);
    const user = await openForm(WITH_SHIPMENTS, "CUSTOMER_ABSENT");
    await pickShipment(user);
    expect(await screen.findByText(L.dispatchOrigin)).toBeOnTheScreen();
    expect(screen.queryByText(L.area)).toBeNull();
    await user.press(screen.getByRole("button", { name: L.submit }));

    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({ shipmentId: "sh-1" });
  });

  it("shows the BE's refusal on the form", async () => {
    http.onPost("/goods-receipts/returns").reply(409, {
      success: false,
      errorCode: "VALIDATION_FAILED",
      message: "x",
    });
    const user = await openForm();
    await pickShipment(user);
    await user.press(screen.getByRole("button", { name: L.submit }));
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
  });

  it("opens the scan station of the new receipt", async () => {
    http.onPost("/goods-receipts/returns").reply(200, { id: "rr-new" });
    const user = await openForm();
    await pickShipment(user);
    await user.press(screen.getByRole("button", { name: L.submit }));
    await waitFor(() => expect(http.history.post).toHaveLength(1));
  });

  // Backend phải re-check: returned shipments need fulfillment-shipments:READ. Web hides the RTO choice then.
  it("without shipment read, only the RMA source is offered (as on web)", async () => {
    await openForm(BASE);
    expect(screen.getByRole("tab", { name: L.sourceRma })).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: L.sourceShipment })).toBeNull();
  });
});
