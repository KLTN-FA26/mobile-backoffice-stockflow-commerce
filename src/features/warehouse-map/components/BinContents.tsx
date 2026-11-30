import { View } from "react-native";

import { STOCK_PACKAGE_PERMISSIONS, WAREHOUSE_LOCATION_LABELS } from "@/constants";
import { stockStatusDisplay } from "@/constants/inventory";
import { MOBILE_LABELS } from "@/constants/mobile";

import { classifyLoadError } from "@/lib/api/load-error";
import { useCan } from "@/lib/auth";
import { formatNumber } from "@/lib/format";

import { LoadErrorState, StatusDot } from "@/components/shared";
import { Skeleton, Text } from "@/components/ui";

import { useLocationSummary } from "../queries";

const D = WAREHOUSE_LOCATION_LABELS.detail;

/**
 * What one location holds, by SKU, lot and stock status (web `LocationContents`; BE `location-summary`): whole cartons,
 * units in them, loose units and the total. The map stays visual only — the source of truth is stock by location (BR-05).
 */
export function BinContents({ locationCode }: { locationCode: string }) {
  // UI-only — Backend phải re-check (inventory-stock-packages:READ; 403 for a warehouse outside the viewer's scope)
  const canRead = useCan(STOCK_PACKAGE_PERMISSIONS.read);
  const query = useLocationSummary(locationCode, canRead);

  const body = () => {
    if (!canRead)
      return (
        <Text variant="meta" tone="tertiary">
          {D.contentsNoPermission}
        </Text>
      );
    if (query.isError)
      return (
        <LoadErrorState
          kind={classifyLoadError(query.error)}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      );
    if (!query.data) return <Skeleton className="h-[48px] w-full" />;
    if (query.data.length === 0)
      return (
        <Text variant="meta" tone="tertiary">
          {D.noContents}
        </Text>
      );
    return query.data.map((line) => (
      <View
        key={`${line.sku}|${line.lotNumber ?? ""}|${line.status}`}
        className="gap-[4px] rounded-[8px] bg-bg-subtle p-[8px]"
      >
        <View className="flex-row items-center justify-between gap-[8px]">
          <Text weight="semibold" mono className="min-w-0 flex-1">
            {line.lotNumber ? `${line.sku} · ${D.lot} ${line.lotNumber}` : line.sku}
          </Text>
          <StatusDot domain="stock" status={stockStatusDisplay(line.status)} />
        </View>
        <Text variant="meta" tone="secondary">
          {[
            `${D.wholeCartons}: ${formatNumber(line.wholeCartons)}`,
            `${D.looseUnits}: ${formatNumber(line.looseUnits)}`,
            `${D.totalUnits}: ${formatNumber(line.totalUnits)}`,
          ].join(" · ")}
        </Text>
      </View>
    ));
  };

  return (
    <View className="gap-[8px]">
      <Text weight="semibold">{MOBILE_LABELS.warehouseMap.binContents(locationCode)}</Text>
      {body()}
    </View>
  );
}
