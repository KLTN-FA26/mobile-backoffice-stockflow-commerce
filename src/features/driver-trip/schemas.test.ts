import { stop, trip, tripRow } from "./__fixtures__/trip";
import {
  driverStopArrivalInputSchema,
  driverTripDetailSchema,
  driverTripListSchema,
  driverTripMilestoneInputSchema,
  driverTripRowSchema,
  driverTripStatusSchema,
} from "./schemas";

describe("driverTripStatusSchema (docs 09 §5.2)", () => {
  it("reads the three statuses a driver sees", () => {
    for (const status of ["ASSIGNED", "DISPATCHED", "COMPLETED"]) {
      expect(driverTripStatusSchema.parse(status)).toBe(status);
    }
  });

  it("reads a status the BE adds later as UNKNOWN instead of failing the screen", () => {
    expect(driverTripStatusSchema.parse("CANCELLED")).toBe("UNKNOWN");
  });
});

describe("driverTripRowSchema", () => {
  it("parses a row and accepts the BE leaving out null fields", () => {
    const {
      vehiclePlate: _p,
      departedAt: _d,
      completedAt: _c,
      assignedAt: _a,
      ...bare
    } = tripRow();
    expect(driverTripRowSchema.parse(bare)).toMatchObject({ code: "CX-HCM-0001", stopCount: 2 });
    expect(driverTripListSchema.parse([tripRow(), tripRow({ loadId: "load-2" })])).toHaveLength(2);
  });

  it("refuses a negative count or a bad instant (contract bug → invalid-data)", () => {
    expect(driverTripRowSchema.safeParse(tripRow({ stopCount: -1 })).success).toBe(false);
    expect(driverTripRowSchema.safeParse({ ...tripRow(), departedAt: "yesterday" }).success).toBe(
      false,
    );
  });
});

describe("driverTripDetailSchema", () => {
  it("parses the detail with its stops, lines and milestones", () => {
    const parsed = driverTripDetailSchema.parse(trip());
    expect(parsed.stops[0]).toMatchObject({
      shipmentCode: "SHP-0001",
      cartonCount: 7,
      canArrive: false,
    });
    expect(parsed.stops[0]?.lines[0]).toEqual({
      sku: "SKU-A",
      productName: "Thùng carton 5 lớp",
      cartons: 7,
    });
    expect(parsed.pendingShipmentCodes).toEqual(["SHP-0001", "SHP-0002"]);
  });

  it("treats missing pending codes and milestones as empty lists (BE omits empty / null fields)", () => {
    const { pendingShipmentCodes: _p, milestones: _m, ...bare } = trip();
    const parsed = driverTripDetailSchema.parse(bare);
    expect(parsed.pendingShipmentCodes).toEqual([]);
    expect(parsed.milestones).toEqual([]);
  });

  // docs 09 §4.5: the old carrier milestones (PICKED_UP / IN_TRANSIT) stay read only — a value the driver app does not know
  it("reads a milestone it does not know as UNKNOWN", () => {
    const raw = {
      ...trip(),
      milestones: [
        { milestone: "PICKED_UP", recordedAt: "2026-12-11T03:00:00Z", enteredOnBehalf: true },
      ],
    };
    expect(driverTripDetailSchema.parse(raw).milestones[0]?.milestone).toBe("UNKNOWN");
  });

  it("needs the version (optimistic lock) and the BE's action flags", () => {
    const { version: _v, ...noVersion } = trip();
    expect(driverTripDetailSchema.safeParse(noVersion).success).toBe(false);
    const { canDepart: _c, ...noFlag } = trip();
    expect(driverTripDetailSchema.safeParse(noFlag).success).toBe(false);
  });
});

describe("milestone inputs ({ version })", () => {
  it("need the trip, a whole non-negative version, and the stop for an arrival", () => {
    expect(driverTripMilestoneInputSchema.parse({ loadId: "l", version: 0 })).toEqual({
      loadId: "l",
      version: 0,
    });
    expect(driverTripMilestoneInputSchema.safeParse({ loadId: "l", version: -1 }).success).toBe(
      false,
    );
    expect(driverTripMilestoneInputSchema.safeParse({ loadId: "", version: 1 }).success).toBe(
      false,
    );
    expect(driverStopArrivalInputSchema.safeParse({ loadId: "l", version: 1 }).success).toBe(false);
    expect(
      driverStopArrivalInputSchema.parse({ loadId: "l", version: 1, shipmentId: "s" }),
    ).toEqual({
      loadId: "l",
      version: 1,
      shipmentId: "s",
    });
  });
});

describe("driverStopSchema — P5 fields (P5-api-contract)", () => {
  it("reads the recorded result, its date and counts, and canRecord", () => {
    const raw = {
      ...trip(),
      stops: [
        {
          ...stop(),
          result: "DELIVERED_WITH_EXCEPTIONS",
          deliveredOn: "2026-12-11",
          receivedCartons: 5,
          refusedCartons: 1,
          missingCartons: 1,
          canRecord: false,
        },
      ],
    };
    expect(driverTripDetailSchema.parse(raw).stops[0]).toMatchObject({
      result: "DELIVERED_WITH_EXCEPTIONS",
      deliveredOn: "2026-12-11",
      receivedCartons: 5,
      canRecord: false,
    });
  });

  it("a stop without canRecord (BE before P5) cannot be recorded; an unknown result is UNKNOWN", () => {
    const { canRecord: _c, ...bare } = stop();
    const parsed = driverTripDetailSchema.parse({ ...trip(), stops: [{ ...bare, result: "LOST" }] });
    expect(parsed.stops[0]?.canRecord).toBe(false);
    expect(parsed.stops[0]?.result).toBe("UNKNOWN");
  });
});
