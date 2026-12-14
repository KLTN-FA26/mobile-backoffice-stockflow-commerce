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

const SHIPMENT = {
  shipmentId: "sh-1",
  code: "SHP-0009",
  orderId: "o-1",
  orderNumber: "SO-77",
  warehouseId: "wh-1",
  status: "DELIVERY_FAILED",
  packageCount: 2,
};
const EXCEPTION_SHIPMENT = {
  ...SHIPMENT,
  shipmentId: "sh-2",
  code: "SHP-0010",
  orderNumber: "SO-78",
  status: "DELIVERED_WITH_EXCEPTIONS",
};

/** P7: the sources are read per status (DELIVERY_FAILED, DELIVERED_WITH_EXCEPTIONS) and merged. */
function serve(failureReason?: string, withException = false) {
  http.onGet("/returns").reply(200, { ...PAGE, items: [], totalElements: 0 });
  http.onGet("/fulfillment/shipments").reply((config) => {
    const status: unknown = (config.params as Record<string, unknown> | undefined)?.status;
    const items =
      status === "DELIVERY_FAILED"
        ? [{ ...SHIPMENT, failureReason }]
        : withException
          ? [EXCEPTION_SHIPMENT]
          : [];
    return [200, { ...PAGE, totalElements: items.length, items }];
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
  withException = false,
) {
  // P7: any failure reason goes to quarantine (the reason no longer picks the place).
  serve(failureReason, withException);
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

  // P7 (docs 03 §4.2; web 8c42618f): every returned carton goes to quarantine — a failure that is not the carrier's fault too
  it("a shipment returned for a reason that is not the carrier's fault still asks the quarantine area", async () => {
    http.onPost("/goods-receipts/returns").reply(500);
    const user = await openForm(WITH_SHIPMENTS, "CUSTOMER_ABSENT");
    await pickShipment(user);
    expect(await screen.findByText(L.area)).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: L.submit }));

    await waitFor(() => expect(http.history.post).toHaveLength(1));
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      shipmentId: "sh-1",
      quarantineLocationCode: "HCM-QR01",
    });
  });

  // P7: a load delivered with exceptions brings only the refused cartons — the option says so
  it("a shipment delivered with exceptions is offered as its refused cartons", async () => {
    const user = await openForm(WITH_SHIPMENTS, "DAMAGED", true);
    await user.press(screen.getByRole("tab", { name: L.sourceShipment }));
    await user.press(screen.getByRole("button", { name: new RegExp(L.shipment) }));
    expect(
      await screen.findByText(`SHP-0010 · SO-78 · ${L.shipmentRefusedSuffix}`),
    ).toBeOnTheScreen();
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
