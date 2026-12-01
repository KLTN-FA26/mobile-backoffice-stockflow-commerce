import { useLocalSearchParams } from "expo-router";

import { useWorkingWarehouseId } from "@/hooks/use-working-warehouse";

import { PutBackLineScreen } from "./PutBackLineScreen";

/** The line in its row's warehouse queue (`?warehouseId=` from the list), else the default warehouse's. */
export function PutBackLineRoute({ lineId }: { lineId: string }) {
  const { warehouseId } = useLocalSearchParams<{ warehouseId?: string }>();
  const fallback = useWorkingWarehouseId();
  return <PutBackLineScreen lineId={lineId} warehouseId={warehouseId || fallback} />;
}
