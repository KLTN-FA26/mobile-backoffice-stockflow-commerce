import { DELIVERY_LABELS } from "@/constants/mobile/driver-delivery";

import {
  CARTONS,
  damagedDraft,
  deliveredDraft,
  exceptionDraft,
  failedDraft,
  refusedAllDraft,
} from "./__fixtures__/delivery";
import { stop } from "./__fixtures__/trip";
import {
  cartonCounts,
  cartonLabel,
  cartonsForChoice,
  emptyDeliveryDraft,
  incidentPackageIds,
  recordsCartons,
  stopCountsLine,
  toDeliveryRequest,
  uploadJobs,
} from "./delivery-selectors";

import type { DeliveryDraft } from "./types";

/** Every file "uploaded" as `id:<name>`. */
const uploadedFor = (draft: DeliveryDraft) =>
  new Map(uploadJobs(draft).map(({ file }) => [file.uri, `id:${file.name}`]));

describe("emptyDeliveryDraft", () => {
  it("opens with no result and every carton received (docs 09 §4.3 step 4)", () => {
    const draft = emptyDeliveryDraft(CARTONS);
    expect(draft.result).toBeNull();
    expect(draft.cartons.map((c) => c.outcome)).toEqual(["RECEIVED", "RECEIVED", "RECEIVED"]);
    expect(draft.incident).toEqual({ type: null, cause: "", packageIds: [], photos: [] });
  });
});

describe("cartonLabel / cartonCounts", () => {
  it("names a carton by its label, then its LPN, then its id", () => {
    expect(CARTONS.map(cartonLabel)).toEqual(["LBL-1", "LBL-2", "LPN0003"]);
    expect(cartonLabel({ packageId: "pkg-9", labelCode: null, lpn: null })).toBe("pkg-9");
  });

  it("counts received / refused / missing", () => {
    expect(cartonCounts(damagedDraft().cartons)).toEqual({ received: 1, refused: 1, missing: 1 });
  });
});

describe("recordsCartons / cartonsForChoice", () => {
  it("records each carton for an exception and for a shipment refused by the customer only", () => {
    expect(recordsCartons(exceptionDraft())).toBe(true);
    expect(recordsCartons(refusedAllDraft())).toBe(true);
    expect(recordsCartons(deliveredDraft())).toBe(false);
    expect(recordsCartons(failedDraft())).toBe(false);
  });

  // docs 09 §4.3 step 5: the customer refuses every carton → each one is refused (reason + photo kept)
  it("turns every carton refused when the customer refuses the shipment, keeping what was recorded", () => {
    const cartons = cartonsForChoice(exceptionDraft().cartons, {
      result: "FAILED",
      failureReason: "REFUSED",
    });
    expect(cartons.map((c) => c.outcome)).toEqual(["REFUSED", "REFUSED", "REFUSED"]);
    expect(cartons[1]?.refusalReason).toBe("WRONG_ITEM");
  });

  it("goes back to received when an all-refused list becomes an exception; otherwise keeps the list", () => {
    const back = cartonsForChoice(refusedAllDraft().cartons, {
      result: "DELIVERED_WITH_EXCEPTIONS",
      failureReason: "REFUSED",
    });
    expect(back.map((c) => c.outcome)).toEqual(["RECEIVED", "RECEIVED", "RECEIVED"]);
    const kept = exceptionDraft().cartons;
    expect(cartonsForChoice(kept, { result: "DELIVERED_WITH_EXCEPTIONS", failureReason: null })).toEqual(kept);
  });

  // BR-53: the incident covers the missing and damaged cartons
  it("fills the incident with the missing / damaged cartons", () => {
    expect(incidentPackageIds(damagedDraft().cartons)).toEqual(["pkg-2", "pkg-3"]);
  });
});

describe("uploadJobs — the files of the chosen result, by contract kind", () => {
  it("Giao đủ: the POD only", () => {
    expect(uploadJobs(deliveredDraft()).map((j) => [j.kind, j.file.name])).toEqual([["POD", "pod-1.jpg"]]);
  });

  it("an exception: POD, refused cartons' photos, incident photos", () => {
    expect(uploadJobs(damagedDraft()).map((j) => [j.kind, j.file.name])).toEqual([
      ["POD", "pod-1.jpg"],
      ["REFUSAL", "refusal-pkg-2.jpg"],
      ["INCIDENT", "incident-1.jpg"],
    ]);
  });

  it("a failure: the evidence, plus each refused carton's photo when the customer refused it", () => {
    expect(uploadJobs(failedDraft()).map((j) => j.kind)).toEqual(["FAILURE_EVIDENCE"]);
    expect(uploadJobs(refusedAllDraft()).map((j) => j.kind)).toEqual([
      "FAILURE_EVIDENCE",
      "REFUSAL",
      "REFUSAL",
      "REFUSAL",
    ]);
  });

  it("leaves out files of a result no longer chosen", () => {
    const draft = deliveredDraft({ evidencePhotos: failedDraft().evidencePhotos });
    expect(uploadJobs(draft).map((j) => j.kind)).toEqual(["POD"]);
  });
});

describe("toDeliveryRequest — DeliveryRecordRequest of P5-api-contract", () => {
  it("Giao đủ: POD ids, trimmed reservation, the trip version", () => {
    const draft = deliveredDraft({ reservation: "  móp vỏ  " });
    expect(toDeliveryRequest(draft, uploadedFor(draft), 7)).toEqual({
      result: "DELIVERED",
      version: 7,
      podUploadIds: ["id:pod-1.jpg"],
      reservation: "móp vỏ",
    });
  });

  it("an exception: every carton, reason + photos only on refused ones, and the incident", () => {
    const draft = damagedDraft({ reservation: "" });
    const body = toDeliveryRequest(draft, uploadedFor(draft), 3);
    expect(body.cartons).toEqual([
      { packageId: "pkg-1", outcome: "RECEIVED" },
      {
        packageId: "pkg-2",
        outcome: "REFUSED",
        refusalReason: "WET",
        photoUploadIds: ["id:refusal-pkg-2.jpg"],
      },
      { packageId: "pkg-3", outcome: "MISSING" },
    ]);
    expect(body.incidents).toEqual([
      {
        type: "DAMAGED",
        cause: "Mưa ướt thùng, rơi một thùng dọc đường",
        packageIds: ["pkg-2", "pkg-3"],
        photoUploadIds: ["id:incident-1.jpg"],
      },
    ]);
    expect(body.reservation).toBeUndefined();
    expect(body.failureReason).toBeUndefined();
  });

  it("a failure: reason, note, evidence; no POD; cartons only when refused by the customer", () => {
    const draft = failedDraft({ failureReason: "OTHER", failureNote: " Tới trễ " });
    expect(toDeliveryRequest(draft, uploadedFor(draft), 2)).toEqual({
      result: "FAILED",
      version: 2,
      failureReason: "OTHER",
      failureNote: "Tới trễ",
      evidenceUploadIds: ["id:evidence-1.jpg"],
    });
    const refused = refusedAllDraft();
    expect(toDeliveryRequest(refused, uploadedFor(refused), 2).cartons).toHaveLength(3);
  });

  it("refuses a draft without a result or with a file not uploaded", () => {
    expect(() => toDeliveryRequest({ ...deliveredDraft(), result: null }, new Map(), 1)).toThrow();
    expect(() => toDeliveryRequest(deliveredDraft(), new Map(), 1)).toThrow(/pod-1\.jpg/);
  });
});

describe("stopCountsLine", () => {
  it("says the counts the BE sends, none when it sends none", () => {
    expect(stopCountsLine(stop({ receivedCartons: 5, refusedCartons: 1, missingCartons: 1 }))).toBe(
      DELIVERY_LABELS.counts(5, 1, 1),
    );
    expect(stopCountsLine(stop({ receivedCartons: 7 }))).toBe(DELIVERY_LABELS.counts(7, 0, 0));
    expect(stopCountsLine(stop())).toBeUndefined();
  });
});
