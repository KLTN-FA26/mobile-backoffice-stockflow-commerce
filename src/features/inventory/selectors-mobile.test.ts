import { INVENTORY_LABELS, STOCK_MOVEMENT_LABELS } from "@/constants/inventory";

import { movementTypeLabel, selectWarehouseByCode } from "./selectors";
import { movementStatusLabel } from "./selectors-mobile";

// Mobile-only: web covers these through its screen tests; they keep the per-file coverage gate on selectors.
describe("inventory selectors (mobile)", () => {
  it("localizes a known movement type and keeps a newer one verbatim", () => {
    expect(movementTypeLabel("MOVE")).toBe(STOCK_MOVEMENT_LABELS.MOVE);
    expect(movementTypeLabel("NEW_KIND")).toBe("NEW_KIND");
  });

  it("shows a status change, one known side, or nothing", () => {
    expect(movementStatusLabel("AVAILABLE", "EXPIRED")).toBe(
      `AVAILABLE ${INVENTORY_LABELS.statusTransition} EXPIRED`,
    );
    expect(movementStatusLabel("AVAILABLE", "AVAILABLE")).toBe("AVAILABLE");
    expect(movementStatusLabel(null, "EXPIRED")).toBe("EXPIRED");
    expect(movementStatusLabel(null, null)).toBe(INVENTORY_LABELS.missing);
  });

  it("finds a warehouse by its code, case and spaces aside, or none", () => {
    const directory = [{ warehouseId: "wh-1", code: "HCM", name: "Kho HCM", active: true }];
    expect(selectWarehouseByCode(directory, " hcm ")?.warehouseId).toBe("wh-1");
    expect(selectWarehouseByCode(directory, "HN")).toBeNull();
  });
});
