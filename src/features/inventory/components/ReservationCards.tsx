import { View } from "react-native";

import { INVENTORY_LABELS as L } from "@/constants/inventory";
import { PAGE_SIZE } from "@/constants/table";

import { classifyLoadError } from "@/lib/api/load-error";
import { formatDateTime } from "@/lib/format";

import { Card, EmptyStateNoData, LoadErrorState } from "@/components/shared";
import { Skeleton, Text } from "@/components/ui";

import { useReservations } from "../queries";

import type { StockReservation } from "../types";

function HoldCard({ hold }: { hold: StockReservation }) {
  const amount =
    hold.cartons == null
      ? String(hold.quantity)
      : `${L.cartonCount(hold.cartons)} · ${L.unitCount(hold.quantity)}`;
  return (
    <Card className="gap-[4px] p-[16px]">
      <View className="flex-row justify-between gap-[8px]">
        <Text weight="semibold" mono>{`${L.order}: ${hold.orderNumber ?? L.missing}`}</Text>
        <Text variant="meta" tone="secondary">
          {hold.status}
        </Text>
      </View>
      <Text variant="meta" tone="secondary">
        {[hold.locationCode, hold.lotNumber, amount].filter(Boolean).join(" · ")}
      </Text>
      <Text variant="meta" tone="tertiary">
        {`${L.reservedAt}: ${formatDateTime(hold.reservedAt)}${hold.closedAt ? ` · ${L.closedAt}: ${formatDateTime(hold.closedAt)}` : ""}`}
      </Text>
      {hold.releaseReason ? (
        <Text variant="meta" tone="tertiary">{`${L.releaseReason}: ${hold.releaseReason}`}</Text>
      ) : null}
    </Card>
  );
}

/**
 * Holds on one SKU, newest first as the BE orders them (web `InventoryReservationsSection`): the first page, with the
 * count when there are more. The status stays the BE's raw code, as on web.
 */
export function ReservationCards({ sku }: { sku: string }) {
  const query = useReservations({ sku, page: 0, size: PAGE_SIZE.md });
  const data = query.data;
  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {data && data.totalElements > data.items.length
          ? `${L.reservationsTitle} · ${L.showing} ${data.items.length} / ${data.totalElements}`
          : L.reservationsTitle}
      </Text>
      {query.isLoading ? (
        <Skeleton className="h-[96px] rounded-lg" />
      ) : query.isError ? (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : data?.items.length ? (
        data.items.map((hold) => <HoldCard key={hold.reservationId} hold={hold} />)
      ) : (
        <EmptyStateNoData title={L.noReservations} />
      )}
    </View>
  );
}
