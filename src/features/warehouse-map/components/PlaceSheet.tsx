import { useState } from "react";
import { View } from "react-native";

import { AREA_TYPE_LABELS, UI_LABELS } from "@/constants";

import { formatNumber } from "@/lib/format";

import { InfoRow, StatusDot } from "@/components/shared";
import { Sheet, Text } from "@/components/ui";

import { boxOf } from "../selectors";

import { BinContents } from "./BinContents";
import { ShelfLevels } from "./ShelfLevels";

import type { PlaceRow } from "../place-list";
import type { Footprint, Zone } from "../types";

const L = UI_LABELS.warehouseMap;
const P = L.panel;

const footprintText = (f: Footprint) => {
  const b = boxOf(f);
  return `(${formatNumber(b.x)}, ${formatNumber(b.y)}) · ${formatNumber(f.width)} × ${formatNumber(f.length)} m · ${f.rotation}°`;
};

/**
 * The shelf / area just picked (web `PlaceDetailDialog`, as a sheet — N5): status and effective status, position, zone
 * and pick faces or location code, then the levels × bins; a bin (or a storage area) shows what it holds. View only:
 * changing status, editing and printing labels are the manager's, on the web (D3, D4).
 */
export function PlaceSheet({
  place,
  zones,
  initialBin = null,
  onClose,
}: {
  place: PlaceRow;
  zones: readonly Zone[];
  /** A bin already open — the location "Xem trên bản đồ" was asked for. */
  initialBin?: string | null;
  onClose: () => void;
}) {
  const [bin, setBin] = useState<string | null>(initialBin);
  const item = place.kind === "shelf" ? place.shelf : place.area;
  return (
    <Sheet
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={`${item.code} · ${item.name}`}
      scrollable
    >
      <View className="gap-[12px]">
        <View>
          <InfoRow
            label={P.title}
            value={place.kind === "shelf" ? P.shelf : AREA_TYPE_LABELS[place.area.type]}
          />
          <InfoRow label={P.status} value={<StatusDot domain="location" status={item.status} />} />
          <InfoRow
            label={P.effectiveStatus}
            value={<StatusDot domain="location" status={item.effectiveStatus} />}
          />
          <InfoRow label={P.footprint} value={footprintText(item.footprint)} />
          {place.kind === "shelf" ? (
            <>
              <InfoRow
                label={P.zone}
                value={zones.find((zone) => zone.id === place.shelf.zoneId)?.name ?? P.noZone}
              />
              <InfoRow
                label={P.pickFaces}
                value={
                  (["north", "east", "south", "west"] as const)
                    .filter((face) => place.shelf.pickFaces[face])
                    .map((face) => L.faces[face])
                    .join(", ") || P.noPickFace
                }
              />
            </>
          ) : (
            <InfoRow
              label={P.locationCode}
              value={place.area.locationCode ?? P.nonStorage}
              mono={Boolean(place.area.locationCode)}
            />
          )}
        </View>
        {place.kind === "shelf" ? (
          <View className="gap-[8px]">
            <Text weight="semibold">{P.levels}</Text>
            <ShelfLevels shelf={place.shelf} selectedBin={bin} onSelectBin={setBin} />
          </View>
        ) : null}
        {place.kind === "shelf" && bin ? <BinContents key={bin} locationCode={bin} /> : null}
        {place.kind === "area" && place.area.locationCode ? (
          <BinContents locationCode={place.area.locationCode} />
        ) : null}
      </View>
    </Sheet>
  );
}
