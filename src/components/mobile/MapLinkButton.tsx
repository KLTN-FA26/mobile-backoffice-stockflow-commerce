import { router } from "expo-router";

import { WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useCan } from "@/lib/auth";

import { Button } from "@/components/ui";

/**
 * "Xem trên bản đồ" for a location a worker has to walk to (a putaway stop, a pick line): opens the warehouse map over
 * the station with that location lit up. Hidden without `warehouse-locations:READ`, which the map needs.
 */
export function MapLinkButton({
  locationCode,
  warehouseId,
}: {
  locationCode: string;
  /** The station's warehouse; absent = the map opens on the default warehouse. */
  warehouseId?: string | null;
}) {
  // Backend phải re-check (GET /warehouses/{id}/layout needs warehouse-locations:READ)
  const canRead = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  if (!canRead) return null;
  return (
    <Button
      size="sm"
      variant="secondary"
      label={MOBILE_LABELS.warehouseMap.viewOnMap}
      accessibilityLabel={MOBILE_LABELS.warehouseMap.viewOnMapFor(locationCode)}
      onPress={() =>
        router.push({
          pathname: MOBILE_ROUTES.placeMap,
          params: { focus: locationCode, ...(warehouseId ? { warehouseId } : {}) },
        })
      }
    />
  );
}
