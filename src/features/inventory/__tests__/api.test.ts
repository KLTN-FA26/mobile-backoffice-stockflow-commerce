import MockAdapter from "axios-mock-adapter";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import {
  approveAdjustment,
  createAdjustment,
  listMovements,
  rejectAdjustment,
  withdrawAdjustment,
} from "../api";

// Mobile api contract (axios-mock-adapter): web's transport test runs on msw, which mobile has not got.
const http = new MockAdapter(api);
const UUID = "6f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const adjustment = {
  adjustmentId: UUID,
  number: "ADJ-0001",
  locationCode: "HCM-A01",
  sku: "SKU-1",
  direction: "WRITE_OFF",
  reason: "DAMAGED",
  status: "PENDING_APPROVAL",
  requestedBy: UUID,
  requestedAt: "2026-11-30T03:00:00Z",
  version: 0,
};
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

beforeEach(() => http.reset());

describe("inventory api", () => {
  it("lists the ledger with its filters", async () => {
    http.onGet("/inventory/movements").reply(200, page([]));
    await listMovements({ page: 0, size: 20, sku: "SKU-1", type: "MOVE" });
    expect(http.history.get[0]?.params).toEqual({ page: 0, size: 20, sku: "SKU-1", type: "MOVE" });
  });

  // Docs 20 BR-14: one whole carton by LPN; BR-04: OTHER needs a note (zod, before any request)
  it("creates an adjustment for one carton", async () => {
    http.onPost("/inventory/adjustments").reply(200, adjustment);
    await createAdjustment({ lpn: "lpn-1", direction: "WRITE_OFF", reason: "DAMAGED", note: "" });
    expect(JSON.parse(String(http.history.post[0]?.data))).toEqual({
      lpn: "LPN-1",
      direction: "WRITE_OFF",
      reason: "DAMAGED",
    });
  });

  it("approves, rejects with a reason and withdraws on their own paths", async () => {
    http.onPost().reply(200, adjustment);
    await approveAdjustment(UUID);
    await rejectAdjustment(UUID, { reason: "Sai thùng" });
    await withdrawAdjustment(UUID);
    expect(http.history.post.map((r) => r.url)).toEqual([
      `/inventory/adjustments/${UUID}/approval`,
      `/inventory/adjustments/${UUID}/rejection`,
      `/inventory/adjustments/${UUID}/withdrawal`,
    ]);
  });

  it("turns the BE refusal into an ApiError with its code", async () => {
    http.onPost(`/inventory/adjustments/${UUID}/approval`).reply(409, {
      success: false,
      errorCode: "OPTIMISTIC_LOCK",
      message: "x",
    });
    await expect(approveAdjustment(UUID)).rejects.toMatchObject({ code: "OPTIMISTIC_LOCK" });
    await expect(approveAdjustment(UUID)).rejects.toBeInstanceOf(ApiError);
  });
});
