import { WarehouseMapScreen } from "@/features/warehouse-map/components/WarehouseMapScreen";

/**
 * `/place-map?warehouseId=…&focus=…` — the warehouse map over the putaway trip or pick station that asked, with one
 * location lit up. A modal of its own, so closing it returns to the station whatever tab that is in.
 */
export default function PlaceMapRoute() {
  return <WarehouseMapScreen />;
}
