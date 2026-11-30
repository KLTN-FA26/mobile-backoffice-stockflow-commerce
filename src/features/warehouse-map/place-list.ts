/**
 * Mobile only: the shelves and areas of a layout as one list under the plan — the accessible way to pick a place (SVG
 * shapes are not reachable by a screen reader, and a shelf is a few points wide at fit zoom). Pure.
 */

import { normalizeSearchText } from "@/lib/search";

import type { LayoutArea, LayoutShelf, WarehouseLayout } from "./types";

export type PlaceRow =
  | { kind: "shelf"; id: string; code: string; name: string; shelf: LayoutShelf }
  | { kind: "area"; id: string; code: string; name: string; area: LayoutArea };

const byCode = (a: PlaceRow, b: PlaceRow) =>
  a.code.localeCompare(b.code, undefined, { numeric: true });

/** Shelves then areas, each by code; `query` matches code or name, accent- and case-insensitive. */
export function placeRows(
  layout: Pick<WarehouseLayout, "shelves" | "areas">,
  query = "",
): PlaceRow[] {
  const shelves: PlaceRow[] = layout.shelves.map((shelf) => ({
    kind: "shelf",
    id: shelf.id,
    code: shelf.code,
    name: shelf.name,
    shelf,
  }));
  const areas: PlaceRow[] = layout.areas.map((area) => ({
    kind: "area",
    id: area.id,
    code: area.code,
    name: area.name,
    area,
  }));
  const needle = normalizeSearchText(query.trim());
  const match = (row: PlaceRow) =>
    needle === "" ||
    normalizeSearchText(row.code).includes(needle) ||
    normalizeSearchText(row.name).includes(needle);
  return [...shelves.sort(byCode), ...areas.sort(byCode)].filter(match);
}
