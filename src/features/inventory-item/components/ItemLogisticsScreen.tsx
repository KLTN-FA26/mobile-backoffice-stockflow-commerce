import { router, useCanGoBack } from "expo-router";
import { KeyboardAvoidingView, Platform, View } from "react-native";

import { UI_LABELS } from "@/constants";
import { INVENTORY_ITEM_UI_LABELS as L } from "@/constants/labels-inventory-item";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { useHideTabBar } from "@/components/mobile/use-hide-tab-bar";
import { Card, DetailSkeleton, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { inventoryItemCapabilities } from "../lifecycle";
import { useInventoryItem } from "../queries";

import { ItemLogisticsForm } from "./ItemLogisticsForm";

/**
 * `warehouse/inventory-items/[id]/logistics` — edit one SKU's logistics (web `ItemLogisticsForm` popup → a form
 * screen, N5). Always read fresh (`staleTime: 0`) so the version sent is the latest.
 */
export function ItemLogisticsScreen({ id }: { id: string }) {
  useHideTabBar();
  // Backend phải re-check (inventory-inventory-items:UPDATE)
  const { canEdit } = inventoryItemCapabilities(usePermissionChecker());
  const query = useInventoryItem(id, { enabled: canEdit, staleTime: 0 });
  const canGoBack = useCanGoBack();
  const leave = () =>
    canGoBack ? router.back() : router.replace(MOBILE_ROUTES.inventoryItems.detail(id));
  const item = query.data;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-bg-base"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScreenHeader
        title={item ? `${L.editLogistics} · ${item.sku}` : L.editLogistics}
        onBack={leave}
      />
      {!canEdit ? (
        <Card className="mx-[16px] p-[16px]">
          <Text tone="secondary">{UI_LABELS.loadError.noReadTitle}</Text>
        </Card>
      ) : query.isError && classifyLoadError(query.error) === "not-found" ? (
        // The item is gone (a save or reload got 404): not the old form again
        <LoadErrorState kind="not-found" title={L.notFound} />
      ) : item ? (
        <ItemLogisticsForm
          key={item.id}
          item={item}
          onReload={() => query.refetch()}
          onDone={leave}
        />
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (
        <View className="flex-1">
          <DetailSkeleton />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
