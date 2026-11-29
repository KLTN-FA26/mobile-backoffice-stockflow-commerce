import { useLocalSearchParams } from "expo-router";

import { useDefaultWarehouseId } from "@/hooks/use-default-warehouse-id";

import { PutBackLineScreen } from "./PutBackLineScreen";

/** The line in its row's warehouse queue (`?warehouseId=` from the list), else the default warehouse's. */
export function PutBackLineRoute({ lineId }: { lineId: string }) {
  const { warehouseId } = useLocalSearchParams<{ warehouseId?: string }>();
  const fallback = useDefaultWarehouseId();
  return <PutBackLineScreen lineId={lineId} warehouseId={warehouseId || fallback} />;
}
