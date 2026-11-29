import { prePickStagingOnly } from "./selectors";

import type { TaskCandidate } from "./types";

// Mobile-only: web covers prePickStagingOnly through its create-task dialog test; this keeps the per-file gate.
const candidate = (over: Partial<TaskCandidate>): TaskCandidate => ({
  orderId: "o-1",
  orderNumber: "SO-1",
  warehouseId: "wh-1",
  lineCount: 1,
  totalQuantity: 1,
  lines: [],
  orderStatus: "READY",
  partialShipmentAllowed: false,
  ...over,
});

// Docs 07 §4.1 step 2: an order awaiting stock without partial shipment is only picked ahead to staging
describe("prePickStagingOnly", () => {
  it("awaiting stock without partial shipment → staging only", () => {
    expect(prePickStagingOnly(candidate({ orderStatus: "AWAITING_STOCK" }))).toBe(true);
  });

  it("partial shipment allowed, another status, or no candidate → not staging only", () => {
    expect(
      prePickStagingOnly(
        candidate({ orderStatus: "AWAITING_STOCK", partialShipmentAllowed: true }),
      ),
    ).toBe(false);
    expect(prePickStagingOnly(candidate({}))).toBe(false);
    expect(prePickStagingOnly(undefined)).toBe(false);
  });
});
