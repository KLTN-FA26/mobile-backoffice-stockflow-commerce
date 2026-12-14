import { DELIVERY_LABELS } from "@/constants/mobile/driver-delivery";
import { DRIVER_TRIP_LABELS, DRIVER_TRIP_STATUSES } from "@/constants/mobile/driver-trip";

import { arrivedTrip } from "./__fixtures__/delivery";
import { onTheRoad, readyToReturn, stop, trip } from "./__fixtures__/trip";
import {
  canArriveAtStop,
  canRecordAtStop,
  canRecordIncident,
  DRIVER_TRIP_TRANSITIONS,
  driverTripActions,
  stopRecordGate,
} from "./lifecycle";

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

describe("stopRecordGate / canRecordAtStop — Ghi kết quả, once per stop (BR-50, docs 09 §4.3 step 1)", () => {
  const R = DELIVERY_LABELS.notes;
  const road = arrivedTrip();
  const open = road.stops[0] ?? stop();

  it("opens the form for the driver once arrived on a stop the BE opens, three permission sets", () => {
    expect(stopRecordGate(road, open, DRIVER)).toEqual({ mode: "record" });
    expect(canRecordAtStop(road, open, DRIVER)).toBe(true);
    expect(stopRecordGate(road, open, VIEW)).toEqual({ mode: "note", note: R.noUpdate });
    expect(stopRecordGate(road, open, NONE)).toEqual({ mode: "note", note: R.noUpdate });
    expect(canRecordAtStop(road, open, VIEW)).toBe(false);
  });

  // BR-50 (chốt 11/12/2026, no redelivery on site): a stop with a result is read only, for everyone
  it("a stop with a result is read only, whatever the permissions or the BE flag", () => {
    const done = { ...open, result: "DELIVERED_WITH_EXCEPTIONS" as const, canRecord: true };
    expect(stopRecordGate(road, done, DRIVER)).toEqual({ mode: "result" });
    expect(stopRecordGate(road, done, NONE)).toEqual({ mode: "result" });
    expect(canRecordAtStop(road, done, DRIVER)).toBe(false);
    expect(stopRecordGate(readyToReturn({ status: "COMPLETED" }), done, DRIVER)).toEqual({ mode: "result" });
  });

  // BR-51: ARRIVED first (409 SHIPMENT_NOT_ARRIVED)
  it("not before Đã tới nơi, not when the BE says no, not on a trip that is not running", () => {
    expect(stopRecordGate(road, { ...open, arrivedAt: null }, DRIVER)).toEqual({
      mode: "note",
      note: R.notArrived,
    });
    expect(stopRecordGate(road, { ...open, canRecord: false }, DRIVER)).toEqual({
      mode: "note",
      note: R.notOpen,
    });
    expect(stopRecordGate({ ...road, status: "COMPLETED" }, open, DRIVER)).toEqual({
      mode: "note",
      note: R.tripNotRunning,
    });
  });
});

describe("canRecordIncident — Ghi sự cố on the road (BR-53)", () => {
  it("on a running trip that has left, for the driver only", () => {
    expect(canRecordIncident(onTheRoad(), DRIVER)).toBe(true);
    expect(canRecordIncident(onTheRoad(), VIEW)).toBe(false);
    expect(canRecordIncident(onTheRoad(), NONE)).toBe(false);
  });

  it("not before leaving, not on a completed trip, not without stops", () => {
    expect(canRecordIncident(trip(), DRIVER)).toBe(false);
    expect(canRecordIncident(onTheRoad({ status: "COMPLETED" }), DRIVER)).toBe(false);
    expect(canRecordIncident(onTheRoad({ stops: [] }), DRIVER)).toBe(false);
  });
});
