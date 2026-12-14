import { DELIVERY_VALIDATION as V } from "@/constants/mobile/driver-delivery";

import {
  CARTON_IDS,
  damagedDraft,
  deliveredDraft,
  exceptionDraft,
  failedDraft,
  photo,
  refusedAllDraft,
} from "./__fixtures__/delivery";
import {
  deliveryDraftSchema,
  incidentInputSchema,
  incidentRequiredPackageIds,
} from "./input-schemas";

import type { DeliveryDraft } from "./types";

const schema = deliveryDraftSchema(CARTON_IDS);

/** Every message of a failed parse, keyed by its path ("cartons.1.photos"). */
function issues(draft: DeliveryDraft): Record<string, string> {
  const result = schema.safeParse(draft);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
}

const five = Array.from({ length: 5 }, (_, i) => photo(`p-${i}.jpg`));
const six = [...five, photo("p-6.jpg")];

describe("deliveryDraftSchema — a result is chosen", () => {
  it("refuses a draft without a result", () => {
    expect(issues({ ...deliveredDraft(), result: null })).toEqual({ result: V.resultRequired });
  });
});

describe("Giao đủ — BR-50 (docs 09 §4.3 step 3)", () => {
  it("accepts 1–5 POD files, images or PDF, with a reservation", () => {
    expect(issues(deliveredDraft())).toEqual({});
    expect(issues(deliveredDraft({ podPhotos: five }))).toEqual({});
    expect(issues(deliveredDraft({ podPhotos: [photo("bb.pdf", "application/pdf")] }))).toEqual({});
  });

  // BR-50: POD 1–5 files, required whenever a carton is received
  it("refuses no POD and more than five", () => {
    expect(issues(deliveredDraft({ podPhotos: [] }))).toEqual({ podPhotos: V.podCount });
    expect(issues(deliveredDraft({ podPhotos: six }))).toEqual({ podPhotos: V.photosMax });
  });

  it("caps the reservation at 1000 characters", () => {
    expect(issues(deliveredDraft({ reservation: "x".repeat(1001) }))).toEqual({
      reservation: V.reservationMax,
    });
  });
});

describe("Giao có ngoại lệ — BR-50, BR-52 (docs 09 §4.3 steps 2, 4)", () => {
  it("accepts every carton recorded, one refused for a criterion with a photo", () => {
    expect(issues(exceptionDraft())).toEqual({});
  });

  // BR-50: every carton of the shipment on the trip, once each
  it("refuses a list that misses, repeats or adds a carton", () => {
    const base = exceptionDraft();
    expect(issues({ ...base, cartons: base.cartons.slice(1) })).toMatchObject({
      cartons: V.cartonsIncomplete,
    });
    const first = base.cartons[0];
    if (first === undefined) throw new Error("fixture");
    expect(issues({ ...base, cartons: [...base.cartons.slice(0, 2), first] })).toMatchObject({
      cartons: V.cartonsIncomplete,
    });
    expect(
      issues({ ...base, cartons: [...base.cartons, { ...first, packageId: "pkg-x" }] }),
    ).toMatchObject({ cartons: V.cartonsIncomplete });
  });

  // 09 §4.3 step 4: at least one received AND at least one refused / missing
  it("needs a received carton and a refused or missing one", () => {
    const base = exceptionDraft();
    const allReceived = base.cartons.map((c) => ({ ...c, outcome: "RECEIVED" as const }));
    expect(issues({ ...base, cartons: allReceived })).toEqual({ cartons: V.exceptionShape });
    const noneReceived = base.cartons.map((c) => ({ ...c, outcome: "MISSING" as const, photos: [] }));
    expect(issues({ ...base, cartons: noneReceived, incident: damagedDraft().incident })).toMatchObject({
      cartons: V.exceptionShape,
    });
  });

  // BR-52: a refused carton needs its reason (the delivery-terms criteria) and at least one photo
  it("refuses a refused carton without a reason or a photo", () => {
    const base = exceptionDraft();
    const cartons = base.cartons.map((c) =>
      c.packageId === "pkg-2" ? { ...c, refusalReason: null, photos: [] } : c,
    );
    expect(issues({ ...base, cartons })).toEqual({
      "cartons.1.refusalReason": V.refusalReason,
      "cartons.1.photos": V.refusalPhoto,
    });
  });

  it("caps a carton's photos at five and its note at 500 characters", () => {
    const base = exceptionDraft();
    const cartons = base.cartons.map((c) =>
      c.packageId === "pkg-2" ? { ...c, photos: six, note: "n".repeat(501) } : c,
    );
    expect(issues({ ...base, cartons })).toEqual({
      "cartons.1.photos": V.photosMax,
      "cartons.1.note": V.noteMax,
    });
  });

  it("still needs the POD (cartons were received)", () => {
    expect(issues(exceptionDraft({ podPhotos: [] }))).toEqual({ podPhotos: V.podCount });
  });
});

describe("incident rule — BR-53 (docs 09 §4.3 steps 4, 9)", () => {
  it("lists the missing cartons and those refused as damaged, not a wrong item", () => {
    expect(incidentRequiredPackageIds(damagedDraft().cartons)).toEqual(["pkg-2", "pkg-3"]);
    expect(incidentRequiredPackageIds(exceptionDraft().cartons)).toEqual([]);
  });

  it("accepts the incident block covering those cartons", () => {
    expect(issues(damagedDraft())).toEqual({});
  });

  it("needs the type, the cause and every missing / damaged carton", () => {
    const draft = damagedDraft();
    expect(
      issues({ ...draft, incident: { type: null, cause: " ", packageIds: ["pkg-2"], photos: [] } }),
    ).toEqual({
      "incident.type": V.incidentType,
      "incident.cause": V.incidentCause,
      "incident.packageIds": V.incidentCoverage,
    });
  });

  it("caps the cause at 1000 characters and the photos at five (photos are optional)", () => {
    const draft = damagedDraft();
    expect(
      issues({ ...draft, incident: { ...draft.incident, cause: "c".repeat(1001), photos: six } }),
    ).toEqual({ "incident.cause": V.causeMax, "incident.photos": V.photosMax });
  });

  it("asks nothing of the incident when no carton is missing or damaged", () => {
    expect(issues(exceptionDraft())).toEqual({});
  });
});

describe("Giao thất bại — BR-50 (docs 09 §4.3 step 5)", () => {
  it("accepts a reason with 1–5 evidence photos; no POD needed", () => {
    expect(issues(failedDraft())).toEqual({});
  });

  it("needs a reason and 1–5 evidence photos", () => {
    expect(issues(failedDraft({ failureReason: null, evidencePhotos: [] }))).toEqual({
      failureReason: V.reasonRequired,
      evidencePhotos: V.evidenceCount,
    });
    expect(issues(failedDraft({ evidencePhotos: six }))).toEqual({ evidencePhotos: V.photosMax });
  });

  it("needs the note with OTHER, and caps it at 500 characters", () => {
    expect(issues(failedDraft({ failureReason: "OTHER", failureNote: "  " }))).toEqual({
      failureNote: V.noteRequired,
    });
    expect(issues(failedDraft({ failureReason: "OTHER", failureNote: "Tới trễ giờ hẹn" }))).toEqual({});
    expect(issues(failedDraft({ failureNote: "n".repeat(501) }))).toEqual({ failureNote: V.noteMax });
  });

  it("refused by the customer: every carton refused, each with its reason and photo", () => {
    expect(issues(refusedAllDraft())).toEqual({});
    const draft = refusedAllDraft();
    const oneReceived = draft.cartons.map((c, i) => (i === 0 ? { ...c, outcome: "RECEIVED" as const } : c));
    expect(issues({ ...draft, cartons: oneReceived })).toEqual({ cartons: V.allRefused });
    const noPhoto = draft.cartons.map((c, i) => (i === 2 ? { ...c, photos: [] } : c));
    expect(issues({ ...draft, cartons: noPhoto })).toEqual({ "cartons.2.photos": V.refusalPhoto });
    expect(issues({ ...draft, cartons: draft.cartons.slice(1) })).toEqual({
      cartons: V.cartonsIncomplete,
    });
  });

  it("refused as damaged needs the incident too (BR-53)", () => {
    const draft = refusedAllDraft();
    const wet = draft.cartons.map((c) => ({ ...c, refusalReason: "WET" as const }));
    expect(issues({ ...draft, cartons: wet })).toEqual({
      "incident.type": V.incidentType,
      "incident.cause": V.incidentCause,
      "incident.packageIds": V.incidentCoverage,
    });
  });

  it("another reason does not look at the cartons", () => {
    const draft = failedDraft();
    expect(issues({ ...draft, cartons: draft.cartons.slice(1) })).toEqual({});
  });
});

describe("incidentInputSchema — a loose incident on the road (BR-53)", () => {
  const ok = {
    shipmentId: "shp-1",
    type: "LOST" as const,
    cause: "Rơi thùng khi qua ổ gà",
    packageIds: ["pkg-1"],
    photos: [],
  };

  it("accepts a stop, a type, a cause and at least one carton", () => {
    expect(incidentInputSchema.safeParse(ok).success).toBe(true);
  });

  it("refuses each missing part with its own message", () => {
    const result = incidentInputSchema.safeParse({
      shipmentId: "",
      type: null,
      cause: "  ",
      packageIds: [],
      photos: six,
    });
    expect(result.success).toBe(false);
    const messages = result.success ? [] : result.error.issues.map((i) => i.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        V.incidentStop,
        V.incidentType,
        V.incidentCause,
        V.incidentCartons,
        V.photosMax,
      ]),
    );
  });
});
