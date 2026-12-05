import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { INVENTORY_PERMISSIONS } from "@/constants";
import { INVENTORY_LABELS as L } from "@/constants/inventory";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { ApiError } from "@/lib/api/error";
import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { StationScroll } from "@/components/mobile/StationScroll";
import { Card, DetailSkeleton, InfoRow, LoadErrorState, StatusDot } from "@/components/shared";
import { Text } from "@/components/ui";

import { useAdjustment } from "../queries";
import { adjustmentReasonLabel, formatAdjustmentDelta } from "../selectors";

import { AdjustmentActionBar } from "./AdjustmentActionBar";

import type { StockAdjustment } from "../types";

const when = (value: string | null | undefined) => (value ? formatDateTime(value) : null);

function fields(item: StockAdjustment): (readonly [string, string | null | undefined])[] {
  return [
    [L.sku, item.sku],
    [L.location, item.locationCode],
    [L.lot, item.lotNumber],
    [L.adjustmentDelta, formatAdjustmentDelta(item)],
    [L.adjustmentReason, adjustmentReasonLabel(item.reason)],
    [L.note, item.note],
    [L.requestedBy, item.requestedByName ?? item.requestedBy],
    [L.requestedAt, formatDateTime(item.requestedAt)],
    ...(item.countedBy ? ([[L.countedBy, item.countedByName ?? item.countedBy]] as const) : []),
    [L.decidedBy, item.decidedByName ?? item.decidedBy],
    [L.decidedAt, when(item.decidedAt)],
    [L.postedAt, when(item.postedAt)],
    [L.withdrawnAt, when(item.withdrawnAt)],
    [L.rejectionReason, item.rejectionReason],
  ];
}

/** `warehouse/inventory/adjustments/[id]` — one adjustment and what may be done with it (web `AdjustmentDetail`). */
export function AdjustmentDetailScreen({ id }: { id: string }) {
  const canView = useCan(INVENTORY_PERMISSIONS.adjustmentViewPage);
  const canReadAll = useCan(INVENTORY_PERMISSIONS.adjustmentRead);
  const query = useAdjustment(canView && canReadAll ? id : "");
  const canGoBack = useCanGoBack();
  const item = query.data;

  return (
    <View className="flex-1">
      <ScreenHeader
        title={item?.number ?? L.adjustmentDetail}
        titleMono={item !== undefined}
        onBack={() =>
          canGoBack ? router.back() : router.replace(MOBILE_ROUTES.inventory.adjustments)
        }
      />
      {!(canView && canReadAll) ? (
        <Card className="mx-[16px] gap-[4px] p-[16px]">
          <Text weight="semibold">{L.denied}</Text>
          <Text tone="secondary">{L.deniedDescription}</Text>
        </Card>
      ) : item ? (
        <>
          <StationScroll contentContainerClassName="gap-[12px] px-[16px] pt-[8px]">
            <Card className="gap-[8px] p-[16px]">
              <InfoRow label={L.status} value={<StatusDot domain="stock" status={item.status} />} />
              {fields(item).map(([label, value]) =>
                value ? <InfoRow key={label} label={label} value={value} /> : null,
              )}
            </Card>
            <Text variant="meta" tone="tertiary">
              {L.approvalPolicy}
            </Text>
          </StationScroll>
          <AdjustmentActionBar adjustment={item} />
        </>
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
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
