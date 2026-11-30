import type { ColorToken } from "@/lib/tokens";

/**
 * The warehouse zone a screen belongs to — one per tab. Warehouses colour-code their areas
 * (receiving dock, storage, dispatch); the app does the same so a worker sees where they are at a
 * glance: the hub's icon chips take the zone colour (`ui-style.md` §4). Colour is never the only cue:
 * the header title and the tab label always name the zone.
 */
export type Zone = "inbound" | "warehouse" | "fulfillment" | "account";

export const ZONE_TOKEN: Record<Zone, ColorToken> = {
  inbound: "zone-inbound",
  warehouse: "zone-warehouse",
  fulfillment: "zone-fulfillment",
  account: "zone-account",
};

// Whole class names, not built from the token at runtime: NativeWind only generates classes it can
// read in the source.
export const ZONE_CHIP_CLASS: Record<Zone, string> = {
  inbound: "bg-zone-inbound/10",
  warehouse: "bg-zone-warehouse/10",
  fulfillment: "bg-zone-fulfillment/10",
  account: "bg-zone-account/10",
};
