import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { PUT_BACK_LABELS as P, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useListParams } from "@/hooks/use-list-params";
import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { useAuthStore, usePermissionChecker } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, ListScreen, RecordCard, SearchField } from "@/components/shared";
import { Badge, Text } from "@/components/ui";

import { canViewPutBacks } from "../pick-line-lifecycle";
import { usePutBacks } from "../queries";

import type { PutBackRow } from "../types";

const C = P.column;
const lineId = (row: PutBackRow) => row.lineId;
const noop = () => undefined;

function matches(row: PutBackRow, q: string): boolean {
  const needle = q.trim().toUpperCase();
  if (!needle) return true;
  return [row.orderNumber, row.sku, row.lpn, row.fromLocationCode].some((v) =>
    v?.toUpperCase().includes(needle),
  );
}

/**
 * `fulfillment/put-backs` — cartons picked for cancelled orders, waiting to go back (web `PutBackScreen`): the default
 * warehouse (N9); BE has no search, so one page (≤ 200) is filtered on the device, with a note when it is cut.
 */
export function PutBackListScreen() {
  const can = usePermissionChecker();
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  // Backend phải re-check (fulfillment-picking:READ, data scope)
  const canRead = canViewPutBacks({ can, userId });
  const list = useListParams({ q: "" });
  // N9: waits for the working warehouse, so the first request is already the right one.
  const working = useWorkingWarehouse();
  const query = usePutBacks(working.warehouseId, canRead && working.settled);
  const canGoBack = useCanGoBack();
  const data = query.data;
  const rows = (data?.items ?? []).filter((row) => matches(row, list.debouncedQ));
  const cut =
    data && data.totalElements > data.items.length
      ? P.truncated(data.items.length, data.totalElements)
      : undefined;

  return (
    <View className="flex-1">
      <ScreenHeader title={P.title} onBack={canGoBack ? () => router.back() : undefined} />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text tone="secondary">{UI_LABELS.loadError.noReadTitle}</Text>
        </Card>
      ) : (
        <ListScreen<PutBackRow>
          status={data ? "success" : query.isError ? "error" : "pending"}
          error={query.error}
          onRetry={() => void query.refetch()}
          items={rows}
          header={
            <View className="gap-[8px] px-[16px] pb-[8px] pt-[12px]">
              <SearchField
                value={list.params.q}
                onChangeText={(value) => list.setParam("q", value)}
                placeholder={P.searchPlaceholder}
                accessibilityLabel={`${MOBILE_LABELS.search}: ${P.searchPlaceholder}`}
              />
              {cut ? (
                <Text variant="meta" tone="warning">
                  {cut}
                </Text>
              ) : null}
            </View>
          }
          renderItem={(row) => (
            <RecordCard
              title={row.lpn ?? row.sku}
              titleMono
              // Damaged carton goes to a quarantine area, not back to a bin — flagged like the web row.
              status={row.quarantine ? <Badge label={P.quarantineBadge} /> : undefined}
              subtitle={`${C.order}: ${row.orderNumber} · ${row.sku}${row.lotNumber ? ` · ${C.lot} ${row.lotNumber}` : ""}`}
              meta={`${C.fromLocation}: ${row.fromLocationCode}${row.pickedAt ? ` · ${formatDateTime(row.pickedAt)}` : ""}`}
              metaRight={`${C.pickedQty}: ${row.pickedQty}`}
              onPress={() =>
                router.navigate(MOBILE_ROUTES.putBackLine(row.lineId, row.warehouseId))
              }
              accessibilityLabel={P.actionFor(row.sku, row.orderNumber)}
            />
          )}
          keyExtractor={lineId}
          hasActiveFilters={list.debouncedQ.trim() !== ""}
          emptyNoData={{ title: P.emptyInWarehouse, description: P.emptyDescription }}
          onClearFilters={list.reset}
          hasNextPage={false}
          isFetchingNextPage={false}
          onEndReached={noop}
          isRefetching={query.isRefetching}
          onRefresh={() => void query.refetch()}
        />
      )}
    </View>
  );
}
