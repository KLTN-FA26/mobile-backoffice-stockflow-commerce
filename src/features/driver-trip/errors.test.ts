import { DRIVER_TRIP_ERROR_MESSAGES as M } from "@/constants/mobile/driver-trip";

import { ApiError } from "@/lib/api/error";

import {
  driverTripErrorMessage,
  isMilestoneAlreadyRecorded,
  pendingShipmentCodesOf,
} from "./errors";

const apiError = (code: string, details?: Record<string, unknown>, message = "") =>
  new ApiError(409, code, message, undefined, undefined, undefined, undefined, details);

describe("driver trip errors (P4-api-contract)", () => {
  it("says each contract code in Vietnamese", () => {
    for (const code of [
      "TRIP_NOT_DEPARTED",
      "TRIP_SHIPMENTS_PENDING",
      "SHIPMENT_NOT_ON_TRIP",
      "SHIPMENT_ALREADY_SETTLED",
      "TRACKING_MILESTONE_LOAD_NOT_DISPATCHED",
      "OPTIMISTIC_LOCK",
      "LOAD_NOT_FOUND",
    ] as const) {
      expect(driverTripErrorMessage(apiError(code))).toBe(M[code]);
    }
  });

  it("a milestone already recorded is not an error: nothing to say, the trip just reloads", () => {
    const error = apiError("TRACKING_MILESTONE_ALREADY_RECORDED");
    expect(isMilestoneAlreadyRecorded(error)).toBe(true);
    expect(driverTripErrorMessage(error)).toBeUndefined();
    expect(isMilestoneAlreadyRecorded(apiError("OPTIMISTIC_LOCK"))).toBe(false);
  });

  it("an unknown code keeps the BE's message, else the generic one; not an ApiError → generic", () => {
    expect(driverTripErrorMessage(apiError("SOMETHING_NEW", undefined, "BE nói"))).toBe("BE nói");
    expect(driverTripErrorMessage(apiError("SOMETHING_NEW"))).toBe(M.generic);
    expect(driverTripErrorMessage(apiError("generic"))).toBe(M.generic);
    expect(driverTripErrorMessage(new Error("boom"))).toBe(M.generic);
  });

  // BR-55: "Về kho" refused while shipments are still HANDED_OVER — `details.shipmentCodes`
  it("reads the pending shipment codes of TRIP_SHIPMENTS_PENDING, strings only", () => {
    expect(
      pendingShipmentCodesOf(
        apiError("TRIP_SHIPMENTS_PENDING", { shipmentCodes: ["S-1", 2, "S-3"] }),
      ),
    ).toEqual(["S-1", "S-3"]);
    expect(
      pendingShipmentCodesOf(apiError("TRIP_SHIPMENTS_PENDING", { shipmentCodes: "S-1" })),
    ).toEqual([]);
    expect(pendingShipmentCodesOf(apiError("TRIP_SHIPMENTS_PENDING"))).toEqual([]);
    expect(pendingShipmentCodesOf(apiError("OPTIMISTIC_LOCK", { shipmentCodes: ["S-1"] }))).toEqual(
      [],
    );
    expect(pendingShipmentCodesOf(new Error("x"))).toEqual([]);
  });
});
