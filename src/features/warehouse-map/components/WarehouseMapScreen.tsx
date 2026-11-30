import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { UI_LABELS, WAREHOUSE_LOCATION_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { useDefaultWarehouseId } from "@/hooks/use-default-warehouse-id";
import { useListParams } from "@/hooks/use-list-params";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, LoadErrorState, SelectField, SelectSheet } from "@/components/shared";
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
 * `warehouse/warehouse-map` — the warehouse map, view only (docs 06 §1, §4; web `WarehouseMapView` 2D). The warehouse is
 * picked here (default warehouse, N9; route param `warehouseId`). Editing the map, changing a place's status, printing
 * labels and the 3D view stay on the web. Page needs `warehouse-locations:VIEW_PAGE` (hub), data `:READ`.
 */
export function WarehouseMapScreen() {
  const canGoBack = useCanGoBack();
  // UI-only — Backend phải re-check (GET /warehouses/{id}/layout needs warehouse-locations:READ)
  const canRead = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const list = useListParams({ warehouseId: "" });
  const fallback = useDefaultWarehouseId();
  const warehouses = useWarehouseOptions(canReadWarehouses);
  const [picking, setPicking] = useState(false);
  const warehouseId = list.params.warehouseId || fallback || "";
  const warehouse = (warehouses.data ?? []).find((w) => w.warehouseId === warehouseId);

  const body = () => {
    if (!canReadWarehouses) return <Note text={MOBILE_LABELS.move.noWarehouseAccess} />;
    if (warehouses.isError)
      return (
        <LoadErrorState
          kind={classifyLoadError(warehouses.error)}
          onRetry={() => void warehouses.refetch()}
          retrying={warehouses.isRefetching}
        />
      );
    if (warehouse)
      return <WarehouseMapBody key={warehouse.warehouseId} warehouseId={warehouse.warehouseId} />;
    // A default warehouse or deep link no longer in the active list
    if (warehouses.data && warehouseId) return <Note text={MOBILE_LABELS.move.warehouseInactive} />;
    return null;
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
        <>
          <View className="px-[16px] pb-[12px]">
            <SelectField
              label={MOBILE_LABELS.putaway.warehouse}
              valueText={warehouse?.name}
              placeholder={MOBILE_LABELS.putaway.chooseWarehouse}
              loading={canReadWarehouses && warehouses.isPending}
              onPress={() => setPicking(true)}
            />
          </View>
          <SelectSheet
            open={picking}
            onOpenChange={setPicking}
            title={MOBILE_LABELS.putaway.warehouse}
            options={(warehouses.data ?? []).map((w) => ({ value: w.warehouseId, label: w.name }))}
            value={warehouseId || null}
            onSelect={(id) => list.setParam("warehouseId", Array.isArray(id) ? "" : String(id))}
          />
          {body()}
        </>
      )}
    </View>
  );
}
