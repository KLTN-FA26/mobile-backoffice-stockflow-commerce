import MockAdapter from "axios-mock-adapter";

import { api } from "@/lib/api/client";

import { getInventoryItem, listInventoryItems, saveItemLogistics } from "../api";

// Mobile api contract (axios-mock-adapter): web's mock-contract suite runs on its mock BE, which mobile has not got (D5).
const http = new MockAdapter(api);
const item = {
  id: "it-1",
  sku: "CUP-1",
  version: 3,
  logistics: { unitOfMeasure: "PCS", barcode: null },
};

beforeEach(() => http.reset());

describe("inventory item api", () => {
  it("searches by a trimmed q and leaves it out when blank", async () => {
    http.onGet("/inventory/items").reply(200, {
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    });
    await listInventoryItems({ page: 0, size: 20, q: "  CUP " });
    await listInventoryItems({ page: 0, size: 20, q: "  " });
    expect(http.history.get[0]?.params).toEqual({ page: 0, size: 20, q: "CUP" });
    expect(http.history.get[1]?.params).toEqual({ page: 0, size: 20 });
  });

  it("reads one item; rotatable defaults to true", async () => {
    http.onGet("/inventory/items/it-1").reply(200, item);
    expect((await getInventoryItem("it-1")).logistics.rotatable).toBe(true);
  });

  // BE issue 396: no measures; the read version goes back; a blank barcode is null; rotatable always sent
  it("saves logistics with the version", async () => {
    http.onPut("/inventory/items/it-1/logistics").reply(200, { ...item, version: 4 });
    await saveItemLogistics({
      id: "it-1",
      version: 3,
      values: { unitOfMeasure: " PCS ", barcode: " ", rotatable: false },
    });
    expect(JSON.parse(String(http.history.put[0]?.data))).toEqual({
      version: 3,
      unitOfMeasure: "PCS",
      barcode: null,
      rotatable: false,
    });
  });
});
