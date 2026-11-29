import { router, useCanGoBack } from "expo-router";
import { ScrollView, View } from "react-native";

import { UI_LABELS } from "@/constants";
import { INVENTORY_ITEM_UI_LABELS as L } from "@/constants/labels-inventory-item";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { usePermissionChecker } from "@/lib/auth";

import { BottomActionBar } from "@/components/mobile/BottomActionBar";
import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, DetailSkeleton, InfoRow, LoadErrorState } from "@/components/shared";
import { Text } from "@/components/ui";

import { inventoryItemCapabilities } from "../lifecycle";
import { useInventoryItem } from "../queries";

const R = L.stockRules;

/**
 * `warehouse/inventory-items/[id]` — one SKU's profile (web `InventoryItemDetail`): logistics, and the fixed stock
 * rules (docs 01 BR-17: by lot, no serial, no expiry, FIFO). "Sửa logistics" for who may update.
 */
export function InventoryItemDetailScreen({ id }: { id: string }) {
  // UI-only — Backend phải re-check (BE PR #119: inventory-inventory-items:READ/UPDATE)
  const { canRead, canEdit } = inventoryItemCapabilities(usePermissionChecker());
  const query = useInventoryItem(id, { enabled: canRead });
  const canGoBack = useCanGoBack();
  const item = query.data;

  return (
    <View className="flex-1 bg-bg-base">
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
          <ScrollView contentContainerClassName="gap-[12px] px-[16px] pb-[24px] pt-[8px]">
            <Text weight="semibold">{L.logisticsTitle}</Text>
            <Card className="gap-[8px] p-[16px]">
              <InfoRow label={L.field.unitOfMeasure} value={item.logistics.unitOfMeasure} mono />
              <InfoRow
                label={L.field.barcode}
                value={item.logistics.barcode || L.notProvided}
                mono
              />
              <InfoRow label={L.field.rotatable} value={item.logistics.rotatable ? L.yes : L.no} />
            </Card>
            <Text weight="semibold" className="pt-[12px]">
              {R.title}
            </Text>
            <Card className="gap-[8px] p-[16px]">
              <InfoRow label={R.tracking} value={R.trackingValue} />
              <InfoRow label={R.serial} value={R.serialValue} />
              <InfoRow label={R.expiry} value={R.expiryValue} />
              <InfoRow label={R.removal} value={R.removalValue} />
              <Text variant="meta" tone="tertiary">
                {R.hint}
              </Text>
            </Card>
          </ScrollView>
          {canEdit ? (
            <BottomActionBar
              primary={{
                label: L.editLogistics,
                onPress: () => router.navigate(MOBILE_ROUTES.inventoryItems.logistics(item.id)),
              }}
            />
          ) : null}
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
