import { toScanned } from "./selectors";
import {
  cartonMarks,
  cartonSearchParams,
  cartonsAlreadyAt,
  cartonsInWarehouse,
} from "./selectors-mobile";

import type { Carton, ScannedCarton } from "./types";

// Mobile-only: web covers cartonMarks through its dialog test; these keep the per-file coverage gate on selectors.
const carton = (patch: Partial<Carton> = {}): Carton => ({
  lpn: "LPN-1",
  sku: "SKU-1",
  lotNumber: null,
  onHand: 1,
  reserved: 0,
  status: "IN_STOCK",
  locationCode: "HCM-A01-2-B",
  ...patch,
});
const unverified: ScannedCarton = {
  lpn: "LPN-9",
  sku: null,
  lotNumber: null,
  onHand: null,
  locationCode: null,
};

describe("cartonMarks", () => {
  const list = [
    toScanned(carton()),
    toScanned(carton({ lpn: "LPN-2", locationCode: "HCM-B01" })),
    unverified,
  ];

  it("lists where the cartons stand, skipping unverified ones", () => {
    expect(cartonMarks(list, "", undefined).here).toEqual(["HCM-A01-2-B", "HCM-B01"]);
  });

  // docs 11: a carton already at the destination is flagged and blocks the send
  it("flags the cartons already at the destination", () => {
    const marks = cartonMarks(list, " hcm-b01 ", undefined);
    expect(marks.alreadyAt).toEqual(["LPN-2"]);
    expect([...marks.flagged]).toEqual(["LPN-2"]);
  });

  it("flags the carton the BE refused only while it is still in the list", () => {
    expect([...cartonMarks(list, "", "LPN-1").flagged]).toEqual(["LPN-1"]);
    expect([...cartonMarks(list, "", "LPN-X").flagged]).toEqual([]);
    expect(cartonMarks(list, "", undefined).inList.has("LPN-9")).toBe(true);
  });

  it("no destination yet → nothing already there", () => {
    expect(cartonsAlreadyAt(list, "  ")).toEqual([]);
  });
});

describe("carton finder", () => {
  it("a location code of the tab warehouse searches by location, anything else by SKU", () => {
    expect(cartonSearchParams(" hcm-a01-2-b ", "HCM")).toEqual({ location: "HCM-A01-2-B" });
    expect(cartonSearchParams("sofa-3s-grey", "HCM")).toEqual({ sku: "SOFA-3S-GREY" });
    expect(cartonSearchParams("  ", "HCM")).toBeNull();
  });

  it("keeps only cartons of the tab warehouse", () => {
    const rows = [
      carton(),
      carton({ lpn: "LPN-HN", locationCode: "HN-A01-1-A" }),
      carton({ lpn: "X", locationCode: null }),
    ];
    expect(cartonsInWarehouse(rows, "HCM").map((row) => row.lpn)).toEqual(["LPN-1"]);
  });
});
