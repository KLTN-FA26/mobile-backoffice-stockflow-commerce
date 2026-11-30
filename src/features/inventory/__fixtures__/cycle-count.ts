/**
 * Test-only payloads in CycleCountResponse shape (web `features/inventory/test-support.tsx`, which also carries msw /
 * nuqs helpers the app does not use). Never registered as demo records. `booked` / `adjustments` are absent by default —
 * what a counter on a blind count receives (docs 20 BR-07).
 */

import { cycleCountDto, cycleCountLineDto, cycleCountSummaryDto } from "../cycle-count-schemas";

import type { CycleCount, CycleCountLine, CycleCountSummary } from "../cycle-count-types";

/** The warehouse the sample sheets belong to. */
export const CYCLE_COUNT_WAREHOUSE_ID = "8b9f6fa3-78fc-4552-930b-01d5daf5a0c2";

let seq = 0;
/** A fresh UUID per call (Jest's React Native environment has no `crypto.randomUUID`). */
export const nextUuid = () => {
  seq += 1;
  return `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`;
};

export function cycleCountLineFixture(overrides: Partial<CycleCountLine> = {}) {
  return cycleCountLineDto.parse({
    id: nextUuid(),
    locationCode: "HCM-A01-1-B",
    sku: "CUP-PP-500",
    lotNumber: "PO-1001",
    stockPackageId: nextUuid(),
    lpn: "LPN-20261110-000001",
    recountRequired: false,
    ...overrides,
  });
}

export function cycleCountFixture(overrides: Partial<CycleCount> = {}) {
  return cycleCountDto.parse({
    id: nextUuid(),
    countNumber: "CC-20261112-0001",
    warehouseId: CYCLE_COUNT_WAREHOUSE_ID,
    triggerType: "SHORT_PICK",
    status: "PLANNED",
    blind: true,
    plannedDate: "2026-11-12",
    createdAt: "2026-11-12T01:00:00Z",
    lines: [cycleCountLineFixture()],
    ...overrides,
  });
}

export function cycleCountSummaryFixture(overrides: Partial<CycleCountSummary> = {}) {
  return cycleCountSummaryDto.parse({
    id: nextUuid(),
    countNumber: "CC-20261112-0001",
    warehouseId: CYCLE_COUNT_WAREHOUSE_ID,
    triggerType: "SHORT_PICK",
    status: "PLANNED",
    blind: true,
    plannedDate: "2026-11-12",
    createdAt: "2026-11-12T01:00:00Z",
    lineCount: 1,
    countedCount: 0,
    ...overrides,
  });
}
