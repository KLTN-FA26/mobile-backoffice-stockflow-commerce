import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { UI_LABELS, WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { useListParams } from "@/hooks/use-list-params";
import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { WarehouseMapBody } from "./WarehouseMapBody";

const M = UI_LABELS.warehouseMap.map;

function Note({ text }: { text: string }) {
  return (
    <Text tone="secondary" className="px-[16px] pt-[8px]">
      {text}
    </Text>
  );
}

/**
 * `warehouse/warehouse-map` — the warehouse map, view only (docs 06 §1, §4; web `WarehouseMapView` 2D). It shows the
 * working warehouse (N9), switched on a hub header. Editing the map, changing a place's status, printing
 * labels and the 3D view stay on the web. Page needs `warehouse-locations:VIEW_PAGE` (hub), data `:READ`.
 */
export function WarehouseMapScreen() {
  const canGoBack = useCanGoBack();
  // UI-only — Backend phải re-check (GET /warehouses/{id}/layout needs warehouse-locations:READ)
  const canRead = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  // `focus`: a location code to light up (putaway stop, pick line — mobile only)
  const list = useListParams({ focus: "" });
  // N9: the working warehouse chosen after sign-in; this screen does not change it.
  const working = useWorkingWarehouse();

  const body = () => {
    if (working.status === "free") return <Note text={MOBILE_LABELS.move.noWarehouseAccess} />;
    if (working.status === "error")
      return <LoadErrorState kind={classifyLoadError(working.error)} onRetry={working.retry} />;
    if (working.warehouseId === null) return <DetailSkeleton />;
    return (
      <WarehouseMapBody
        key={working.warehouseId}
        warehouseId={working.warehouseId}
        focus={list.params.focus}
      />
    );
  };

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader
        title={MOBILE_LABELS.warehouseMap.title}
        onBack={canGoBack ? () => router.back() : undefined}
      />
      {!canRead ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{M.loadFailedTitle}</Text>
          <Text tone="secondary">{M.noReadDescription}</Text>
        </Card>
      ) : (
        body()
      )}
    </View>
  );
}
