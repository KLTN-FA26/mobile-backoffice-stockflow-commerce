import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform } from "react-native";

import { INVENTORY_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";
import { MOVE_LABELS as L } from "@/constants/move";

import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, LoadErrorState } from "@/components/shared";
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
 * `warehouse/moves` — move cartons inside one warehouse (docs 11; web: the warehouse-map tab's moves page). Mobile works in
 * the working warehouse (N9); switching it on a hub header starts a fresh station.
 */
export function MoveScreen() {
  useHideTabBar();
  const canGoBack = useCanGoBack();
  // Backend phải re-check (docs 11: POST /inventory/movements needs inventory-stock-items:UPDATE)
  const canMove = useCan(INVENTORY_PERMISSIONS.stockUpdate);
  // N9: the working warehouse chosen after sign-in; this screen does not change it.
  const working = useWorkingWarehouse();
  const warehouse = working.choices.find((choice) => choice.id === working.warehouseId);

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
      ) : working.status === "free" ? (
        <Note text={MOBILE_LABELS.move.noWarehouseAccess} />
      ) : working.status === "error" ? (
        <LoadErrorState kind={classifyLoadError(working.error)} onRetry={working.retry} />
      ) : warehouse ? (
        <MoveStation key={warehouse.id} warehouseId={warehouse.id} prefix={warehouse.code} />
      ) : null}
    </KeyboardAvoidingView>
  );
}
