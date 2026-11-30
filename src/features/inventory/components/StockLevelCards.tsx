import { View } from "react-native";

import { INVENTORY_LABELS as L } from "@/constants/inventory";

import { classifyLoadError } from "@/lib/api/load-error";

import { Card, EmptyStateNoData, LoadErrorState } from "@/components/shared";
import { Skeleton, Text } from "@/components/ui";

import { useStockLevels } from "../queries";

import type { StockLevel } from "../types";

const QUANTITIES = [
  ["onHand", "onHandCartons", L.onHand],
  ["available", "availableCartons", L.available],
  ["reserved", "reservedCartons", L.reserved],
  ["allocated", "allocatedCartons", L.allocated],
  ["atp", "atpCartons", L.atp],
] as const;

/** Web `CartonFigure`: stock is counted in whole cartons (ADR-0011); the units sit under them. */
function Figure({ cartons, units }: { cartons?: number | null; units?: number | null }) {
  if (cartons == null) {
    return (
      <Text weight="semibold">{units == null ? L.missing : units.toLocaleString("vi-VN")}</Text>
    );
  }
  return (
    <View>
      <Text weight="semibold">{L.cartonCount(cartons)}</Text>
      {units == null ? null : (
        <Text variant="meta" tone="tertiary">
          {L.unitCount(units)}
        </Text>
      )}
    </View>
  );
}

function LevelCard({ level }: { level: StockLevel }) {
  return (
    <Card className="gap-[12px] p-[16px]">
      <Text weight="semibold" mono>
        {level.warehouseCode}
      </Text>
      <View className="flex-row flex-wrap gap-y-[12px]">
        {QUANTITIES.map(([key, cartonKey, label]) => (
          <View key={key} className="w-1/2 gap-[2px]">
            <Text variant="meta" tone="tertiary">
              {label}
            </Text>
            <Figure cartons={level[cartonKey]} units={level[key]} />
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Stock of one SKU per warehouse (web `StockOverviewSection` + `StockLevelsTable` → cards). Complete, not paged. */
export function StockLevelCards({ sku }: { sku: string }) {
  const levels = useStockLevels(sku);
  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {L.stockLevelsTitle}
      </Text>
      {levels.isLoading ? (
        <Skeleton className="h-[120px] rounded-lg" />
      ) : levels.isError ? (
        <LoadErrorState
          kind={classifyLoadError(levels.error)}
          onRetry={() => void levels.refetch()}
        />
      ) : levels.data?.length ? (
        levels.data.map((level) => <LevelCard key={level.warehouseCode} level={level} />)
      ) : (
        <EmptyStateNoData title={L.noStockLevels} description={L.noStockLevelsDescription} />
      )}
    </View>
  );
}
