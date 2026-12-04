import { useState } from "react";
import { View } from "react-native";

import { UI_LABELS, WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants";
import { WAREHOUSE_ROUTE_MOBILE_LABELS as WR } from "@/constants/mobile/warehouse-map";

import { useCan } from "@/lib/auth";

import { DetailSkeleton } from "@/components/shared";
import { Text } from "@/components/ui";

import { useWarehouseLayout } from "../queries";
import { routeOrigin } from "../route-line";

import { MapPlan } from "./MapPlan";
import { RouteOverlay } from "./RouteOverlay";

import type { RouteMapPath } from "../route-line";
import type { ReactNode } from "react";

const R = UI_LABELS.warehouseMap.route;

/** A legend swatch: a small token-coloured shape and its words. */
function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <View className="flex-row items-center gap-[6px]">
      <View className={`h-[10px] w-[10px] ${className}`} />
      <Text variant="meta" tone="tertiary">
        {label}
      </Text>
    </View>
  );
}

function Legend({ path }: { path: RouteMapPath }): ReactNode {
  return (
    <View className="flex-row flex-wrap gap-x-[16px] gap-y-[4px]">
      {path.start ? (
        <Swatch className="rounded-[2px] bg-ink-primary" label={R.legendStart} />
      ) : null}
      {routeOrigin(path) !== null ? (
        <Swatch
          className="rounded-full border-2 border-ink-primary bg-bg-surface"
          label={R.legendOrigin}
        />
      ) : null}
      <Swatch className="rounded-full bg-dot-info" label={R.legendNext} />
      {path.stops.some((stop) => stop.state === "done") ? (
        <Swatch className="rounded-full bg-dot-positive" label={R.legendDone} />
      ) : null}
    </View>
  );
}

/**
 * The putaway trip's route on the 2D plan (web `WarehouseRouteMap`, docs 05 §4.5 step 14): the view-only plan with the
 * route drawn over it, a legend and the "estimate" note. Needs `warehouse-locations:READ` — without it, or when the
 * layout fails, one line says so and the stop list still works. The stops come in as props (the putaway feature works
 * them out); the route file puts the two features together.
 */
export function WarehouseRouteMap({
  warehouseId,
  path,
}: {
  warehouseId: string;
  path: RouteMapPath;
}) {
  // Backend phải re-check (GET /warehouses/{id}/layout needs warehouse-locations:READ)
  const canRead = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  const layout = useWarehouseLayout(warehouseId, canRead);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (!canRead) return <Text tone="tertiary">{R.noRead}</Text>;
  if (layout.isPending) return <DetailSkeleton />;
  if (!layout.data) return <Text tone="tertiary">{R.loadFailed}</Text>;
  const { warehouse, shelves } = layout.data;
  return (
    <View accessibilityLabel={R.label} className="gap-[8px]">
      <MapPlan
        layout={layout.data}
        selectedId={selectedId}
        onSelect={setSelectedId}
        overlay={
          <RouteOverlay
            path={path}
            shelves={shelves}
            mapExtent={Math.max(warehouse.mapWidth, warehouse.mapHeight)}
          />
        }
      />
      <Legend path={path} />
      <Text variant="meta" tone="tertiary">
        {WR.note}
      </Text>
    </View>
  );
}
