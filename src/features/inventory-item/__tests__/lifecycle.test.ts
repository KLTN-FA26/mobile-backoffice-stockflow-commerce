import { INVENTORY_ITEM_PERMISSIONS as P } from "@/constants";

import { inventoryItemCapabilities } from "../lifecycle";

import type { PermissionCode } from "@/lib/auth";

// The inventory item has no status lifecycle: permissions alone gate it (web lifecycle.ts). Three sets, as testing.md asks.
const can = (codes: readonly string[]) => (code: PermissionCode) => codes.includes(code);

describe("inventoryItemCapabilities", () => {
  it("no code: nothing", () => {
    expect(inventoryItemCapabilities(can([]))).toEqual({
      canView: false,
      canRead: false,
      canEdit: false,
    });
  });

  it("a reader views and reads, never edits", () => {
    expect(inventoryItemCapabilities(can([P.viewPage, P.read]))).toEqual({
      canView: true,
      canRead: true,
      canEdit: false,
    });
  });

  it("an editor also edits", () => {
    expect(inventoryItemCapabilities(can([P.viewPage, P.read, P.update])).canEdit).toBe(true);
  });
});
