import { useDefaultWarehouseId } from "@/hooks/use-default-warehouse-id";

import { PutBackLineScreen } from "./PutBackLineScreen";

/** The route's line in the default warehouse's queue (the list reads the same query). */
export function PutBackLineRoute({ lineId }: { lineId: string }) {
  return <PutBackLineScreen lineId={lineId} warehouseId={useDefaultWarehouseId()} />;
}
