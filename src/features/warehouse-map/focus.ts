/**
 * Mobile only: where a location code sits on the map, for "Xem trên bản đồ" from a putaway trip stop or a pick line —
 * the shelf holding that bin (and the bin's level), or the storage area with that code. Codes compare upper-case, as
 * the scan fields send them. Pure.
 */

import type { WarehouseLayout } from "./types";

export type LocatedCode = {
  /** The shelf or area to light up on the plan. */
  placeId: string;
  placeCode: string;
  /** The bin's own location code; null for a storage area. */
  bin: string | null;
  levelIndex: number | null;
};

export function locateCode(
  layout: Pick<WarehouseLayout, "shelves" | "areas">,
  code: string,
): LocatedCode | null {
  const wanted = code.trim().toUpperCase();
  if (wanted === "") return null;
  for (const shelf of layout.shelves) {
    for (const level of shelf.levels) {
      const bin = level.bins.find((item) => item.locationCode.toUpperCase() === wanted);
      if (bin)
        return {
          placeId: shelf.id,
          placeCode: shelf.code,
          bin: bin.locationCode,
          levelIndex: level.levelIndex,
        };
    }
  }
  const area = layout.areas.find((item) => item.locationCode?.toUpperCase() === wanted);
  return area ? { placeId: area.id, placeCode: area.code, bin: null, levelIndex: null } : null;
}
