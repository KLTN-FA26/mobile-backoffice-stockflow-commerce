import { router, useCanGoBack } from "expo-router";
import { View } from "react-native";

import { PUTAWAY_LABELS as L, UI_LABELS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useListParams } from "@/hooks/use-list-params";
import { useWorkingWarehouseId } from "@/hooks/use-working-warehouse";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { ListScreen } from "@/components/shared";
import { Text } from "@/components/ui";

import { usePutawayTasks } from "../queries";
import { filterPutawayTasks } from "../selectors";

import { PutawayListHeader } from "./PutawayListHeader";
import { PutawayTaskCard } from "./PutawayTaskCard";

import type { PutawayTask } from "../types";

const taskId = (task: PutawayTask) => task.id;
const NO_TASKS: PutawayTask[] = [];
const noop = () => undefined;

function caption(shown: number, loaded: number, total: number): string {
  // Web shows the cap as a warning: BE returns one page of 200 (docs 05 §4.2)
  if (total > loaded) return L.truncated(loaded, total);
  return `${UI_LABELS.common.showing} ${shown} / ${loaded}`;
}

/**
 * `inbound/putaway` — cartons waiting to be put away in one warehouse (docs 05 §4.2, web `PutawayList`): every
 * warehouse worker sees every task (§2). BE has no search: one page, filtered here on LPN / SKU / lot / location.
 */
export function PutawayListScreen() {
  const list = useListParams({ q: "" });
  // N9: the working warehouse chosen after sign-in; this screen does not change it.
  const warehouseId = useWorkingWarehouseId() ?? "";
  const query = usePutawayTasks({ warehouseId }, { enabled: warehouseId !== "" });
  const canGoBack = useCanGoBack();
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const data = query.data;
  // Keep the BE order (last modified desc); no client re-sort. "Next carton" orders by LPN separately (selectors).
  const rows = data ? filterPutawayTasks(data.items, { q: list.debouncedQ }) : NO_TASKS;

  const header = (
    <PutawayListHeader
      warehouseId={warehouseId}
      q={list.params.q}
      onQChange={(q) => list.setParam("q", q)}
      tasks={data?.items ?? NO_TASKS}
    />
  );

  return (
    <View className="flex-1">
      <ScreenHeader
        title={MOBILE_LABELS.nav.putawayOne}
        onBack={canGoBack ? () => router.back() : undefined}
      />
      {warehouseId === "" ? (
        <View>
          {header}
          <Text tone="secondary" className="px-[16px]">
            {canReadWarehouses
              ? MOBILE_LABELS.putaway.chooseWarehouse
              : MOBILE_LABELS.putaway.noWarehouseAccess}
          </Text>
        </View>
      ) : (
        <ListScreen<PutawayTask>
          status={data ? "success" : query.isError ? "error" : "pending"}
          error={query.error}
          onRetry={() => void query.refetch()}
          items={rows}
          header={header}
          caption={data ? caption(rows.length, data.items.length, data.totalElements) : undefined}
          renderItem={(task) => (
            <PutawayTaskCard
              task={task}
              onPress={() => router.navigate(MOBILE_ROUTES.putaway.task(task.id))}
            />
          )}
          keyExtractor={taskId}
          hasActiveFilters={list.debouncedQ.trim() !== ""}
          emptyNoData={{ title: L.empty.none.title, description: L.empty.none.description }}
          onClearFilters={() => list.setParam("q", "")}
          hasNextPage={false}
          isFetchingNextPage={false}
          onEndReached={noop}
          isRefetching={query.isRefetching}
          isPlaceholderData={query.isPlaceholderData}
          onRefresh={() => void query.refetch()}
        />
      )}
    </View>
  );
}
