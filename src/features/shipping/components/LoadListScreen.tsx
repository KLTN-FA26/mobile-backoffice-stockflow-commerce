import { router, useCanGoBack } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useListParams } from "@/hooks/use-list-params";
import { useListScreenQuery } from "@/hooks/use-list-screen-query";
import { useWorkingWarehouse } from "@/hooks/use-working-warehouse";
import { ApiError } from "@/lib/api/error";
import { useCan } from "@/lib/auth";
import { statusLabelVi } from "@/lib/status-map";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import {
  Card,
  EmptyStateNoResults,
  FilterChips,
  ListScreen,
  SearchField,
} from "@/components/shared";
import { Text } from "@/components/ui";

import { shippingErrorMessage } from "../errors";
import { LOAD_LIST_STATUSES } from "../load-schemas";
import { useLoads } from "../queries";

import { LoadCard } from "./LoadCard";
import { LoadFilterSheet } from "./LoadFilterSheet";

import type { LoadRow } from "../types";
import type { FilterChip } from "@/components/shared";

const S = UI_LABELS.shipping.loads;
const L = MOBILE_LABELS.loads;
const loadId = (item: LoadRow) => item.loadId;
const knownStatus = (status: string) => LOAD_LIST_STATUSES.find((value) => value === status);

/**
 * `fulfillment/loads` — the trucks of the working warehouse (web `LoadList`): search by code, plate, waybill number or plan
 * code, one status. A waybill number of the system's layout with a wrong check digit is 400 `WAYBILL_CHECK_DIGIT_INVALID`: said under the
 * search box, with the way to clear it, not as a failure of the list.
 *  Opening a load, booking and the plan are the coordinator's, on the web.
 */
export function LoadListScreen() {
  // Backend phải re-check (DispatchController: fulfillment-shipments:VIEW_PAGE + READ)
  const canView = useCan(SHIPMENT_PERMISSIONS.viewPage);
  const canReadLoads = useCan(SHIPMENT_PERMISSIONS.read);
  const canRead = canView && canReadLoads;
  const list = useListParams({ q: "", status: "" });
  // N9: the working warehouse chosen after sign-in; no warehouse filter.
  const working = useWorkingWarehouse();
  const [filtering, setFiltering] = useState(false);
  const canGoBack = useCanGoBack();
  const status = knownStatus(list.params.status);
  const search = list.debouncedQ.trim() || undefined;
  const query = useLoads(
    { warehouseId: working.warehouseId ?? undefined, status, search },
    { enabled: canRead && working.settled },
  );
  const screen = useListScreenQuery(query, loadId);
  const badWaybill =
    screen.error instanceof ApiError && screen.error.code === "WAYBILL_CHECK_DIGIT_INVALID";
  const chips: FilterChip[] = [];
  if (status)
    chips.push({
      key: "status",
      label: statusLabelVi(status, "shipment") ?? status,
      onClear: () => list.setParam("status", ""),
    });

  return (
    <View className="flex-1">
      <ScreenHeader title={S.title} onBack={canGoBack ? () => router.back() : undefined} />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text weight="semibold">{L.noRead}</Text>
        </Card>
      ) : (
        <ListScreen<LoadRow>
          {...screen}
          errorState={
            badWaybill ? (
              <EmptyStateNoResults
                title={shippingErrorMessage(screen.error)}
                onClearFilters={() => list.setParam("q", "")}
              />
            ) : undefined
          }
          header={
            <View className="gap-[8px] px-[16px] pb-[8px] pt-[12px]">
              <SearchField
                value={list.params.q}
                onChangeText={(value) => list.setParam("q", value)}
                placeholder={S.searchPlaceholder}
                accessibilityLabel={`${MOBILE_LABELS.search}: ${S.searchScope}`}
                onOpenFilters={() => setFiltering(true)}
                activeFilterCount={chips.length}
              />
              <FilterChips
                showButton={false}
                chips={chips}
                onOpenFilters={() => setFiltering(true)}
                activeCount={chips.length}
              />
            </View>
          }
          caption={
            query.totalElements === null
              ? undefined
              : `${UI_LABELS.common.showing} ${screen.items.length} / ${query.totalElements} ${S.listCaption}`
          }
          renderItem={(item) => (
            <LoadCard
              item={item}
              onPress={() => router.navigate(MOBILE_ROUTES.loads.detail(item.loadId))}
            />
          )}
          keyExtractor={loadId}
          hasActiveFilters={chips.length > 0 || search !== undefined}
          emptyNoData={{ title: S.empty.noDataTitle, description: S.empty.noDataDescription }}
          onClearFilters={() => list.setParams({ q: "", status: "" })}
        />
      )}
      <LoadFilterSheet
        open={filtering}
        onOpenChange={setFiltering}
        value={{ status: list.params.status }}
        onApply={(next) => list.setParams(next)}
      />
    </View>
  );
}
