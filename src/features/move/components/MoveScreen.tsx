import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";

import { INVENTORY_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";
import { MOVE_LABELS as L } from "@/constants/move";

import { useDefaultWarehouseId } from "@/hooks/use-default-warehouse-id";
import { useListParams } from "@/hooks/use-list-params";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, LoadErrorState, SelectField, SelectSheet } from "@/components/shared";
import { Text } from "@/components/ui";

import { MoveStation } from "./MoveStation";

function Note({ text }: { text: string }) {
  return (
    <Text tone="secondary" className="px-[16px] pt-[8px]">
      {text}
    </Text>
  );
}

/**
 * `warehouse/moves` — move cartons inside one warehouse (docs 11; web: the warehouse-map tab's moves page). Mobile picks
 * the warehouse here (default warehouse, N9; route param `warehouseId`); another warehouse starts a fresh station.
 */
export function MoveScreen() {
  useHideTabBar();
  const canGoBack = useCanGoBack();
  // Backend phải re-check (docs 11: POST /inventory/movements needs inventory-stock-items:UPDATE)
  const canMove = useCan(INVENTORY_PERMISSIONS.stockUpdate);
  const list = useListParams({ warehouseId: "" });
  const fallback = useDefaultWarehouseId();
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const warehouses = useWarehouseOptions(canReadWarehouses);
  const [picking, setPicking] = useState(false);
  const warehouseId = list.params.warehouseId || fallback || "";
  const warehouse = (warehouses.data ?? []).find((w) => w.warehouseId === warehouseId);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader title={L.title} onBack={canGoBack ? () => router.back() : undefined} />
      {!canMove ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{L.denied}</Text>
          <Text tone="secondary">{L.deniedDescription}</Text>
        </Card>
      ) : (
        <>
          <View className="px-[16px] pb-[4px]">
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
          {!canReadWarehouses ? (
            <Note text={MOBILE_LABELS.move.noWarehouseAccess} />
          ) : warehouses.isError ? (
            <LoadErrorState
              kind={classifyLoadError(warehouses.error)}
              onRetry={() => void warehouses.refetch()}
              retrying={warehouses.isRefetching}
            />
          ) : warehouse ? (
            <MoveStation
              key={warehouse.warehouseId}
              warehouseId={warehouse.warehouseId}
              prefix={warehouse.code}
            />
          ) : warehouses.data && warehouseId ? (
            // A default warehouse or deep link no longer in the active list
            <Note text={MOBILE_LABELS.move.warehouseInactive} />
          ) : null}
        </>
      )}
    </KeyboardAvoidingView>
  );
}
