import { DRIVER_TRIP_LABELS, DRIVER_TRIP_STATUSES } from "@/constants/mobile/driver-trip";

import { onTheRoad, readyToReturn, stop, trip } from "./__fixtures__/trip";
import { canArriveAtStop, DRIVER_TRIP_TRANSITIONS, driverTripActions } from "./lifecycle";

import type { PermissionCode } from "@/lib/auth";

const N = DRIVER_TRIP_LABELS.notes;
const actor = (codes: readonly string[]) => ({
  can: (code: PermissionCode) => codes.includes(code),
});
const NONE = actor([]);
const VIEW = actor(["driver-trips:VIEW_PAGE", "driver-trips:READ"]);
const DRIVER = actor(["driver-trips:VIEW_PAGE", "driver-trips:READ", "driver-trips:UPDATE"]);

describe("DRIVER_TRIP_TRANSITIONS (docs 09 §5.2)", () => {
  it("has every status a driver sees", () => {
    expect(Object.keys(DRIVER_TRIP_TRANSITIONS).sort()).toEqual([...DRIVER_TRIP_STATUSES].sort());
  });

  it("ASSIGNED → DISPATCHED (handover on the web), DISPATCHED → COMPLETED (BR-55), COMPLETED is terminal", () => {
    expect(DRIVER_TRIP_TRANSITIONS.ASSIGNED).toEqual(["DISPATCHED"]);
    expect(DRIVER_TRIP_TRANSITIONS.DISPATCHED).toEqual(["COMPLETED"]);
    expect(DRIVER_TRIP_TRANSITIONS.COMPLETED).toEqual([]);
  });
});

describe("driverTripActions — the bottom bar, three permission sets", () => {
  // BR-51 (docs 09 §4.5): DEPARTED once, on a dispatched trip, before anything else
  it("Rời kho on a dispatched trip not left yet, for the driver only", () => {
    expect(driverTripActions(trip(), DRIVER)).toEqual({ action: { code: "depart" } });
    expect(driverTripActions(trip(), VIEW)).toEqual({ note: N.noUpdate });
    expect(driverTripActions(trip(), NONE)).toEqual({ note: N.noUpdate });
  });

  // BR-55 (docs 09 §6): "Về kho" only when no shipment is still HANDED_OVER — the pending codes say why it is locked
  it("Về kho once left: locked with the stops still without a result, open when none is left", () => {
    expect(driverTripActions(onTheRoad(), DRIVER)).toEqual({
      action: { code: "return", disabledReason: N.returnBlocked(["SHP-0001", "SHP-0002"]) },
    });
    expect(driverTripActions(readyToReturn(), DRIVER)).toEqual({ action: { code: "return" } });
    expect(driverTripActions(readyToReturn(), VIEW)).toEqual({ note: N.noUpdate });
  });

  it("a blocked return without codes still says why", () => {
    expect(driverTripActions(onTheRoad({ pendingShipmentCodes: [] }), DRIVER)).toEqual({
      action: { code: "return", disabledReason: N.returnBlocked([]) },
    });
    expect(N.returnBlocked([])).not.toBe(N.returnBlocked(["A"]));
  });

  it("an assigned trip is read only: the warehouse hands it over first", () => {
    expect(driverTripActions(trip({ status: "ASSIGNED", canDepart: false }), DRIVER)).toEqual({
      note: N.assigned,
    });
  });

  it("a completed trip (terminal) has no action at all", () => {
    expect(
      driverTripActions(readyToReturn({ status: "COMPLETED", canReturn: false }), DRIVER),
    ).toEqual({ note: N.completed });
  });

  it("an unknown status or a dispatched trip with nothing allowed says there is nothing to do", () => {
    expect(driverTripActions(trip({ status: "UNKNOWN" }), DRIVER)).toEqual({ note: N.nothingToDo });
    expect(driverTripActions(trip({ canDepart: false }), DRIVER)).toEqual({ note: N.nothingToDo });
  });
});

describe("canArriveAtStop — Đã tới nơi, once per stop (BR-51, no redelivery on site)", () => {
  const road = onTheRoad();
  const open = road.stops[0] ?? stop();

  it("the driver may press it on a stop the BE opens", () => {
    expect(canArriveAtStop(road, open, DRIVER)).toBe(true);
    expect(canArriveAtStop(road, open, VIEW)).toBe(false);
    expect(canArriveAtStop(road, open, NONE)).toBe(false);
  });

  it("never twice: a stop already reached has no button", () => {
    expect(canArriveAtStop(road, { ...open, arrivedAt: "2026-12-11T04:00:00Z" }, DRIVER)).toBe(
      false,
    );
  });

  it("not before leaving, not when the BE says no, not on an assigned or completed trip", () => {
    expect(canArriveAtStop(trip(), stop(), DRIVER)).toBe(false);
    expect(canArriveAtStop(road, { ...open, canArrive: false }, DRIVER)).toBe(false);
    expect(canArriveAtStop({ ...road, status: "ASSIGNED" }, open, DRIVER)).toBe(false);
    expect(canArriveAtStop({ ...road, status: "COMPLETED" }, open, DRIVER)).toBe(false);
  });
});
