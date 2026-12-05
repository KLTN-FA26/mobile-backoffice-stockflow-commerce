import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { UI_LABELS } from "@/constants";
import { INVENTORY_ITEM_UI_LABELS as L } from "@/constants/labels-inventory-item";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { Card, DetailSkeleton, InfoRow, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { inventoryItemCapabilities } from "../lifecycle";
import { useInventoryItem } from "../queries";

/**
 * `warehouse/inventory-items/[id]` — one SKU's profile (web `InventoryItemDetail`), read-only: logistics are edited on
 * the product variant (web 2026-12), and the fixed stock-rules card was dropped by the web.
 */
export function InventoryItemDetailScreen({ id }: { id: string }) {
  // UI-only — Backend phải re-check (BE PR #119: inventory-inventory-items:READ)
  const { canRead } = inventoryItemCapabilities(usePermissionChecker());
  const query = useInventoryItem(id, { enabled: canRead });
  const canGoBack = useCanGoBack();
  const item = query.data;

  return (
    <View className="flex-1">
      <ScreenHeader
        title={item?.sku ?? L.title}
        titleMono={item !== undefined}
        onBack={() =>
          canGoBack ? router.back() : router.replace(MOBILE_ROUTES.inventoryItems.list)
        }
      />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text tone="secondary">{UI_LABELS.loadError.noReadTitle}</Text>
        </Card>
      ) : item ? (
        <>
          <StationScroll contentContainerClassName="gap-[12px] px-[16px] pt-[8px]">
            <Text weight="semibold">{L.logisticsTitle}</Text>
            <Card className="gap-[8px] p-[16px]">
              <InfoRow label={L.field.unitOfMeasure} value={item.logistics.unitOfMeasure} mono />
              <InfoRow
                label={L.field.barcode}
                value={item.logistics.barcode || L.notProvided}
                mono
              />
            </Card>
          </StationScroll>
        </>
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          title={classifyLoadError(query.error) === "not-found" ? L.notFound : undefined}
          traceId={query.error instanceof ApiError ? query.error.traceId : undefined}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (
        <DetailSkeleton />
      )}
    </View>
  );
}
