/**
 * Fixtures for recording a stop's delivery result (P5-api-contract, "App tài xế"): the stop's cartons as `GET …/cartons` returns
 * them, local photos, and drafts of the three results. Test only — the app has no mock mode (D5).
 */
import { emptyDeliveryDraft } from "../delivery-selectors";

import { onTheRoad } from "./trip";

import type {
  CartonDraft,
  DeliveryDraft,
  DriverTripDetail,
  LocalFile,
  ShipmentCarton,
} from "../types";

export const CARTONS: ShipmentCarton[] = [
  { packageId: "pkg-1", labelCode: "LBL-1", lpn: "LPN0001", sku: "SKU-A", productName: "Ly giấy" },
  { packageId: "pkg-2", labelCode: "LBL-2", lpn: "LPN0002", sku: "SKU-A", productName: "Ly giấy" },
  { packageId: "pkg-3", labelCode: null, lpn: "LPN0003", sku: "SKU-B", productName: "Nắp ly" },
];

export const CARTON_IDS = CARTONS.map((c) => c.packageId);

export function photo(name: string, contentType = "image/jpeg"): LocalFile {
  return { uri: `file:///cache/${name}`, name, contentType };
}

/** "Giao đủ": one POD photo, a reservation. */
export function deliveredDraft(patch: Partial<DeliveryDraft> = {}): DeliveryDraft {
  return {
    ...emptyDeliveryDraft(CARTONS),
    result: "DELIVERED",
    podPhotos: [photo("pod-1.jpg")],
    reservation: "2 thùng móp vỏ, đã nhận",
    ...patch,
  };
}

const refused = (packageId: string, patch: Partial<CartonDraft> = {}): CartonDraft => ({
  packageId,
  outcome: "REFUSED",
  refusalReason: "WRONG_ITEM",
  photos: [photo(`refusal-${packageId}.jpg`)],
  note: "",
  ...patch,
});

/** "Giao có ngoại lệ": pkg-1 received, pkg-2 refused (wrong item — no incident needed), pkg-3 received. */
export function exceptionDraft(patch: Partial<DeliveryDraft> = {}): DeliveryDraft {
  const base = emptyDeliveryDraft(CARTONS);
  return {
    ...base,
    result: "DELIVERED_WITH_EXCEPTIONS",
    podPhotos: [photo("pod-1.jpg")],
    cartons: base.cartons.map((c) => (c.packageId === "pkg-2" ? refused("pkg-2") : c)),
    ...patch,
  };
}

/** An exception draft with pkg-2 refused as WET and pkg-3 missing — both need the incident (BR-53). */
export function damagedDraft(patch: Partial<DeliveryDraft> = {}): DeliveryDraft {
  const base = exceptionDraft();
  return exceptionDraft({
    cartons: base.cartons.map((c) =>
      c.packageId === "pkg-2"
        ? refused("pkg-2", { refusalReason: "WET" })
        : c.packageId === "pkg-3"
          ? { ...c, outcome: "MISSING" }
          : c,
    ),
    incident: {
      type: "DAMAGED",
      cause: "Mưa ướt thùng, rơi một thùng dọc đường",
      packageIds: ["pkg-2", "pkg-3"],
      photos: [photo("incident-1.jpg")],
    },
    ...patch,
  });
}

/** "Giao thất bại", customer absent. */
export function failedDraft(patch: Partial<DeliveryDraft> = {}): DeliveryDraft {
  return {
    ...emptyDeliveryDraft(CARTONS),
    result: "FAILED",
    failureReason: "CUSTOMER_ABSENT",
    evidencePhotos: [photo("evidence-1.jpg")],
    ...patch,
  };
}

/** "Giao thất bại", the customer refuses the whole shipment: every carton refused with a reason and a photo. */
export function refusedAllDraft(patch: Partial<DeliveryDraft> = {}): DeliveryDraft {
  return failedDraft({
    failureReason: "REFUSED",
    cartons: CARTON_IDS.map((id) => refused(id)),
    ...patch,
  });
}

/** On the road, the first stop reached and still open for a result (BE `canRecord`). */
export function arrivedTrip(patch: Partial<DriverTripDetail> = {}): DriverTripDetail {
  const base = onTheRoad();
  return onTheRoad({
    stops: base.stops.map((s, i) =>
      i === 0 ? { ...s, canArrive: false, arrivedAt: "2026-12-11T04:00:00Z", canRecord: true } : s,
    ),
    ...patch,
  });
}
