/**
 * Fixtures for the driver's trips, shaped like the BE `DriverTripRow` / `DriverTripDetail` (P4-api-contract). Test only — the app
 * has no mock mode (D5).
 */
import type { DriverStop, DriverTripDetail, DriverTripRow } from "../types";

export const TRIP_ID = "load-1";

export function tripRow(patch: Partial<DriverTripRow> = {}): DriverTripRow {
  return {
    loadId: TRIP_ID,
    code: "CX-HCM-0001",
    status: "DISPATCHED",
    vehiclePlate: "51C-123.45",
    vehicleTypeName: "Xe tải 2,5 tấn",
    warehouseName: "Kho HCM",
    stopCount: 2,
    packageCount: 12,
    departedAt: null,
    completedAt: null,
    assignedAt: "2026-12-11T01:00:00Z",
    ...patch,
  };
}

export function stop(patch: Partial<DriverStop> = {}): DriverStop {
  return {
    shipmentId: "shp-1",
    shipmentCode: "SHP-0001",
    orderNumber: "SO-1001",
    customerName: "Công ty An Phát",
    deliveryAddress: "12 Lê Lợi, Quận 1, TP.HCM",
    receiverName: "Chị Lan",
    receiverPhone: "0901 234 567",
    status: "HANDED_OVER",
    arrivedAt: null,
    canArrive: false,
    lines: [{ sku: "SKU-A", productName: "Thùng carton 5 lớp", cartons: 7 }],
    cartonCount: 7,
    canRecord: false,
    ...patch,
  };
}

/** A trip handed over and not left yet: "Rời kho" is the next step. */
export function trip(patch: Partial<DriverTripDetail> = {}): DriverTripDetail {
  return {
    loadId: TRIP_ID,
    code: "CX-HCM-0001",
    status: "DISPATCHED",
    version: 3,
    vehiclePlate: "51C-123.45",
    vehicleTypeName: "Xe tải 2,5 tấn",
    warehouseName: "Kho HCM",
    warehouseAddress: "KCN Tân Bình",
    dispatchedAt: "2026-12-11T02:00:00Z",
    departedAt: null,
    returnedAt: null,
    completedAt: null,
    canDepart: true,
    canReturn: false,
    pendingShipmentCodes: ["SHP-0001", "SHP-0002"],
    stops: [
      stop(),
      stop({
        shipmentId: "shp-2",
        shipmentCode: "SHP-0002",
        orderNumber: "SO-1002",
        customerName: "Cửa hàng Bình Minh",
      }),
    ],
    milestones: [],
    ...patch,
  };
}

/** On the road: left the warehouse, both stops still to reach. */
export function onTheRoad(patch: Partial<DriverTripDetail> = {}): DriverTripDetail {
  const base = trip();
  return trip({
    canDepart: false,
    departedAt: "2026-12-11T03:00:00Z",
    stops: base.stops.map((s) => ({ ...s, canArrive: true })),
    milestones: [
      {
        milestone: "DEPARTED",
        shipmentId: null,
        recordedAt: "2026-12-11T03:00:00Z",
        recordedByName: "Tài xế A",
        enteredOnBehalf: false,
      },
    ],
    ...patch,
  });
}

/** Every stop has its result (P5): "Về kho" opens. */
export function readyToReturn(patch: Partial<DriverTripDetail> = {}): DriverTripDetail {
  const base = onTheRoad();
  return onTheRoad({
    canReturn: true,
    pendingShipmentCodes: [],
    stops: base.stops.map((s) => ({
      ...s,
      canArrive: false,
      arrivedAt: "2026-12-11T04:00:00Z",
      status: "DELIVERED",
    })),
    ...patch,
  });
}
