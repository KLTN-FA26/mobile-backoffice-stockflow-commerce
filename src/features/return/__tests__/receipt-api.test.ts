import MockAdapter from "axios-mock-adapter";

import { api } from "@/lib/api/client";

import { listReturns } from "../api";
import { useReturnReceipts } from "../queries";
import {
  cancelReturnReceipt,
  confirmReturnReceipt,
  createReturnReceipt,
  listReturnReceipts,
  scanReturnCarton,
} from "../receipt-api";

const http = new MockAdapter(api);
const PAGE = {
  items: [],
  page: 0,
  size: 15,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

beforeEach(() => http.reset());

describe("return receipt api (BE ReturnReceiptController)", () => {
  it("lists receipts with the statuses repeated, without URLSearchParams", async () => {
    http.onGet("/goods-receipts/returns").reply(200, PAGE);
    await listReturnReceipts({ statuses: ["DRAFT"], page: 0, size: 15 });
    expect(http.history.get[0]?.params).toEqual({ page: 0, size: 15, status: ["DRAFT"] });
    expect(http.history.get[0]?.paramsSerializer).toEqual({ indexes: null });
  });

  it("lists return requests (the RMA source) the same way", async () => {
    http.onGet("/returns").reply(200, PAGE);
    await listReturns({ statuses: ["AWAITING_RETURN"], page: 0, size: 100 });
    expect(http.history.get[0]?.params).toMatchObject({ status: ["AWAITING_RETURN"], size: 100 });
  });

  // BR-14 (docs 03 §6): one receipt references exactly one source — an RTO shipment or an RMA.
  it("creates a receipt from exactly one source", async () => {
    http.onPost("/goods-receipts/returns").reply(500);
    await createReturnReceipt({ shipmentId: "sh-1", quarantineLocationCode: "HCM-QR01" }).catch(
      () => undefined,
    );
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      shipmentId: "sh-1",
      quarantineLocationCode: "HCM-QR01",
    });
  });

  it("scans a carton by LPN with its condition, and confirms / cancels by path", async () => {
    http.onPost(/\/goods-receipts\/returns\/gr-1\/.*/).reply(500);
    await scanReturnCarton({ id: "gr-1", lpn: "LPN-1", condition: "Móp" }).catch(() => undefined);
    await confirmReturnReceipt({ id: "gr-1" }).catch(() => undefined);
    await cancelReturnReceipt({ id: "gr-1" }).catch(() => undefined);
    expect(http.history.post.map((r) => r.url)).toEqual([
      "/goods-receipts/returns/gr-1/cartons",
      "/goods-receipts/returns/gr-1/confirmation",
      "/goods-receipts/returns/gr-1/cancellation",
    ]);
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      lpn: "LPN-1",
      condition: "Móp",
    });
  });

  it("exposes the list as an infinite query", () => {
    expect(typeof useReturnReceipts).toBe("function");
  });
});
