import MockAdapter from "axios-mock-adapter";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { createMove, getBinSuggestions, getCarton, getWarehouseLayout, listCartons } from "../api";

// Mobile api contract (axios-mock-adapter): web's mock-contract suite runs on its mock BE, which mobile has not got (D5).
const http = new MockAdapter(api);
const carton = {
  lpn: "LPN-1",
  sku: "SKU-1",
  lotNumber: null,
  onHand: 2,
  reserved: 0,
  status: "IN_STOCK",
  locationCode: "HCM-A01",
};

beforeEach(() => http.reset());

describe("move api", () => {
  // docs 11 BR-04, BR-07: the whole list or nothing, idempotent by requestId
  it("moves the cartons with the request id", async () => {
    http
      .onPost("/inventory/movements")
      .reply(200, [{ lpn: "LPN-1", sku: "SKU-1", locationCode: "HCM-B01", status: "IN_STOCK" }]);
    const moved = await createMove({ lpns: ["LPN-1"], toLocation: "HCM-B01" }, "req-1");
    expect(moved[0]?.locationCode).toBe("HCM-B01");
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      requestId: "req-1",
      lpns: ["LPN-1"],
      toLocation: "HCM-B01",
    });
  });

  it("looks up one carton and searches in-stock cartons", async () => {
    http.onGet("/inventory/stock-packages/LPN%2F1").reply(200, { ...carton, lpn: "LPN/1" });
    http.onGet("/inventory/stock-packages").reply(200, { items: [carton], hasNext: false });
    expect((await getCarton("LPN/1")).lpn).toBe("LPN/1");
    await listCartons({ sku: "SKU-1" });
    expect(http.history.get[1]?.params).toEqual({
      sku: "SKU-1",
      status: "IN_STOCK",
      page: 0,
      size: expect.any(Number),
    });
  });

  // Spring reads a repeated `lpn`: lpn=A&lpn=B, not lpn[]=A
  it("asks bin suggestions with a repeated lpn param", async () => {
    http.onGet("/inventory/stock-packages/bin-suggestions").reply(200, { suggestions: [] });
    const result = await getBinSuggestions(["A", "B"]);
    expect(result.overflowAreas).toEqual([]);
    const request = http.history.get[0];
    expect(api.getUri(request)).toContain("lpn=A&lpn=B");
  });

  it("reads the warehouse layout", async () => {
    http.onGet("/warehouses/wh-1/layout").reply(200, { shelves: [], areas: [] });
    expect(await getWarehouseLayout("wh-1")).toEqual({ shelves: [], areas: [] });
  });

  it("turns a success body that breaks the contract into an ApiError", async () => {
    http.onGet("/inventory/stock-packages/LPN-1").reply(200, { nope: true });
    await expect(getCarton("LPN-1")).rejects.toBeInstanceOf(ApiError);
  });
});
