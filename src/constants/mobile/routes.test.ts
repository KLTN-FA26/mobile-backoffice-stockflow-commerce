import { MOBILE_ROUTES } from "./routes";

describe("mobile routes", () => {
  it("keeps the plan's route paths, plus the start route", () => {
    expect(MOBILE_ROUTES).toEqual({
      // R38: the start route resolves to the first hub the user can see.
      start: "/",
      login: "/login",
      selectWarehouse: "/select-warehouse",
      hubs: {
        inbound: "/inbound",
        warehouse: "/warehouse",
        fulfillment: "/fulfillment",
        account: "/account",
      },
      receipts: {
        list: "/inbound/receipts",
        create: "/inbound/receipts/create",
        detail: expect.any(Function),
        count: expect.any(Function),
      },
      returns: {
        list: "/inbound/returns",
        create: "/inbound/returns/create",
        detail: expect.any(Function),
      },
      putaway: {
        list: "/inbound/putaway",
        task: expect.any(Function),
        myTrip: "/inbound/putaway/trip",
        trip: expect.any(Function),
      },
      inventory: {
        overview: "/warehouse/inventory",
        movements: "/warehouse/inventory/movements",
        adjustments: "/warehouse/inventory/adjustments",
        adjustment: expect.any(Function),
        createAdjustment: "/warehouse/inventory/adjustments/create",
        cycleCounts: "/warehouse/inventory/cycle-counts",
        cycleCount: expect.any(Function),
      },
      inventoryItems: {
        list: "/warehouse/inventory-items",
        detail: expect.any(Function),
        logistics: expect.any(Function),
      },
      warehouseMap: "/warehouse/warehouse-map",
      slotting: "/warehouse/slotting",
      moves: "/warehouse/moves",
      orders: { list: "/fulfillment/orders" },
      picking: { list: "/fulfillment/picking", task: expect.any(Function) },
      putBacks: "/fulfillment/put-backs",
      putBackLine: expect.any(Function),
      packing: { list: "/fulfillment/packing", task: expect.any(Function) },
      shipments: { list: "/fulfillment/shipments" },
      loads: {
        list: "/fulfillment/loads",
        detail: expect.any(Function),
        handover: expect.any(Function),
      },
      scanner: "/scanner",
      placeMap: "/place-map",
      tripMap: expect.any(Function),
    });
  });

  it("builds the receipt record routes, with the id escaped", () => {
    expect(MOBILE_ROUTES.receipts.detail("r 1")).toBe("/inbound/receipts/r%201");
    expect(MOBILE_ROUTES.receipts.count("r1")).toBe("/inbound/receipts/r1/count");
    expect(MOBILE_ROUTES.putaway.task("t/1")).toBe("/inbound/putaway/t%2F1");
    expect(MOBILE_ROUTES.putaway.trip("trip 1")).toBe("/inbound/putaway/trips/trip%201");
    expect(MOBILE_ROUTES.tripMap("trip 1")).toBe("/trip-map?tripId=trip%201");
    expect(MOBILE_ROUTES.loads.detail("LD 1")).toBe("/fulfillment/loads/LD%201");
    expect(MOBILE_ROUTES.loads.handover("LD/1")).toBe("/fulfillment/loads/LD%2F1/handover");
  });
});
