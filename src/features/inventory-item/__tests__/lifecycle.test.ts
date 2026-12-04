import { INVENTORY_ITEM_PERMISSIONS as P } from "@/constants";

import { inventoryItemCapabilities } from "../lifecycle";

import type { PermissionCode } from "@/lib/auth";

// The inventory item has no status lifecycle (read-only since the web's 2026-12 change): permissions alone gate it (web lifecycle.ts). Three sets, as testing.md asks.
const can = (codes: readonly string[]) => (code: PermissionCode) => codes.includes(code);

describe("inventoryItemCapabilities", () => {
  it("no code: nothing", () => {
    expect(inventoryItemCapabilities(can([]))).toEqual({
      canView: false,
      canRead: false,
    });
  });

  it("a reader views and reads", () => {
    expect(inventoryItemCapabilities(can([P.viewPage, P.read]))).toEqual({
      canView: true,
      canRead: true,
    });
  });
});
