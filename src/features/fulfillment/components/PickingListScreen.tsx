import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import {
  FULFILLMENT_PICK_PERMISSIONS,
  FULFILLMENT_TASK_OVERSIGHT_PERMISSIONS,
  PICK_API_STATUSES,
  UI_LABELS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { MOBILE_ROUTES } from "@/constants/mobile";

import { useDefaultWarehouseId } from "@/hooks/use-default-warehouse-id";
import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useAuthStore, useCan } from "@/lib/auth";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";
import { statusLabelVi } from "@/lib/status-map";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, FilterChips, ListScreen } from "@/components/shared";
import { Text } from "@/components/ui";

import { useFulfillmentTaskList } from "../queries";

import { PickingFilterSheet } from "./PickingFilterSheet";
import { PickingTaskCard } from "./PickingTaskCard";

import type { FulfillmentTask } from "../types";
import type { FilterChip } from "@/components/shared";

const F = UI_LABELS.fulfillment;
const taskId = (task: FulfillmentTask) => task.taskId;
const knownStatus = (status: string) => PICK_API_STATUSES.find((value) => value === status);

/**
 * `fulfillment/picking` — picking tasks (web `TaskList` scope "picking"): the BE scopes the rows by permission (every
 * task with task-oversight:READ, else the user's own); warehouse (N9 default) and one status, in the route.
 */
export function PickingListScreen() {
  // Backend phải re-check (BE listTasks: fulfillment-pick-lists:READ, data scope)
  const canRead = useCan(FULFILLMENT_PICK_PERMISSIONS.read);
  const seesAll = useCan(FULFILLMENT_TASK_OVERSIGHT_PERMISSIONS.read);
  const selfId = useAuthStore((state) => state.user?.userId ?? null);
  const list = useListParams({ warehouseId: "", status: "" });
  const fallback = useDefaultWarehouseId();
  const warehouses = useWarehouseOptions(useCan(WAREHOUSE_PERMISSIONS.read));
  const [filtering, setFiltering] = useState(false);
  const canGoBack = useCanGoBack();
  const warehouseId = list.params.warehouseId || fallback || "";
  const status = knownStatus(list.params.status);
  const query = useFulfillmentTaskList(
    { warehouseId: warehouseId || undefined, status },
    { enabled: canRead },
  );
  const screen = useListScreenQuery(query, taskId);
  const options = (warehouses.data ?? []).map((w) => ({ value: w.warehouseId, label: w.name }));

  const chips: FilterChip[] = [];
  const warehouseName = options.find((o) => o.value === warehouseId)?.label;
  if (warehouseName)
    chips.push({
      key: "warehouse",
      label: warehouseName,
      onClear: () => list.setParam("warehouseId", ""),
    });
  if (status)
    chips.push({
      key: "status",
      label: statusLabelVi(status, "pick") ?? status,
      onClear: () => list.setParam("status", ""),
    });

  return (
    <View className="flex-1 bg-bg-base">
      <ScreenHeader title={F.pickingTitle} onBack={canGoBack ? () => router.back() : undefined} />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text tone="secondary">{F.noReadDescription}</Text>
        </Card>
      ) : (
        <ListScreen<FulfillmentTask>
          {...screen}
          header={
            <View className="gap-[8px] px-[16px] pb-[8px] pt-[12px]">
              <Text
                variant="meta"
                tone="tertiary"
              >{`${F.filter.scope}: ${seesAll ? F.filter.scopeAll : F.filter.scopeOwn}`}</Text>
              <FilterChips
                chips={chips}
                onOpenFilters={() => setFiltering(true)}
                activeCount={status ? 1 : 0}
              />
            </View>
          }
          renderItem={(task) => (
            <PickingTaskCard
              task={task}
              selfId={selfId}
              onPress={() => router.navigate(MOBILE_ROUTES.picking.task(task.taskId))}
            />
          )}
          keyExtractor={taskId}
          hasActiveFilters={status !== undefined}
          emptyNoData={{ title: F.filter.noMatchTitle, description: F.pickingSubtitle }}
          onClearFilters={() => list.setParam("status", "")}
        />
      )}
      <PickingFilterSheet
        open={filtering}
        onOpenChange={setFiltering}
        value={{ warehouseId, status: list.params.status }}
        warehouses={options}
        onApply={(next) => list.setParams(next)}
      />
    </View>
  );
}
