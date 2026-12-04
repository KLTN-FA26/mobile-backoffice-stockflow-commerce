import { filterTasksOnPage, prePickStagingOnly } from "./selectors";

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

// Web covers filterTasksOnPage through its task list screen test; this keeps the per-file coverage gate.
describe("filterTasksOnPage", () => {
  const row = (taskNumber: string, taskId: string, orderNumber: string, orderId: string) =>
    ({ taskNumber, taskId, orderNumber, orderId }) as unknown as Parameters<
      typeof filterTasksOnPage
    >[0][number];
  const rows = [row("PK-1", "t-1", "SO-1", "o-1"), row("PK-2", "t-2", "SO-2", "o-2")];

  it("empty filters keep every row", () => {
    expect(filterTasksOnPage(rows, { task: " ", order: "" })).toEqual(rows);
  });

  it("matches the task number or id and the order number or id, ignoring case", () => {
    expect(filterTasksOnPage(rows, { task: "pk-2", order: "" })).toEqual([rows[1]]);
    expect(filterTasksOnPage(rows, { task: "T-1", order: "" })).toEqual([rows[0]]);
    expect(filterTasksOnPage(rows, { task: "", order: "so-2" })).toEqual([rows[1]]);
    expect(filterTasksOnPage(rows, { task: "", order: "O-1" })).toEqual([rows[0]]);
    expect(filterTasksOnPage(rows, { task: "PK-1", order: "SO-2" })).toEqual([]);
  });
});
