import { router } from "expo-router";
import { View } from "react-native";

import {
  DRIVER_TRIP_LABELS as L,
  DRIVER_TRIP_PERMISSIONS,
  DRIVER_TRIP_SCOPES,
} from "@/constants/mobile/driver-trip";
import { MOBILE_ROUTES } from "@/constants/mobile/routes";

import { useListParams } from "@/hooks/use-list-params";
import { useCan } from "@/lib/auth";

import { ScreenHeader } from "@/components/mobile/ScreenHeader";
import { Card, ListScreen, Segmented } from "@/components/shared";
import { Text } from "@/components/ui";

import { useDriverTrips } from "../queries";

import { DriverTripCard } from "./DriverTripCard";

import type { DriverTripRow, DriverTripScope } from "../types";

const loadId = (trip: DriverTripRow) => trip.loadId;
const NO_TRIPS: DriverTripRow[] = [];
const noop = () => undefined;
const SCOPE_OPTIONS = DRIVER_TRIP_SCOPES.map((value) => ({ value, label: L.scope[value] }));
const asScope = (value: string): DriverTripScope =>
  DRIVER_TRIP_SCOPES.find((scope) => scope === value) ?? "current";

/**
 * The root of the driver's tab, "Chuyến của tôi" (docs 09 §2: only the trips assigned to me — no prices, other orders or
 * stock). Two groups as a segment kept in the route (`scope`): current (assigned / on the road) and done (back at the warehouse
 * in the last 30 days). The BE returns the whole group, unpaged. Backend phải re-check (driver-trips:READ, BR-51).
 */
export function DriverTripListScreen() {
  const canRead = useCan(DRIVER_TRIP_PERMISSIONS.read);
  const list = useListParams({ scope: "current" });
  const scope = asScope(list.params.scope);
  const query = useDriverTrips(scope, { enabled: canRead });
  const data = query.data;

  const header = (
    <View className="px-[16px] pb-[8px] pt-[12px]">
      <Segmented
        options={SCOPE_OPTIONS}
        value={scope}
        onValueChange={(next) => list.setParam("scope", next)}
      />
    </View>
  );

  return (
    <View className="flex-1">
      <ScreenHeader title={L.tab} />
      {!canRead ? (
        <Card className="mx-[16px] p-[16px]">
          <Text weight="semibold">{L.noRead}</Text>
        </Card>
      ) : (
        <ListScreen<DriverTripRow>
          status={data ? "success" : query.isError ? "error" : "pending"}
          error={query.error}
          onRetry={() => void query.refetch()}
          items={data ?? NO_TRIPS}
          header={header}
          renderItem={(trip) => (
            <DriverTripCard
              trip={trip}
              onPress={() => router.navigate(MOBILE_ROUTES.driverTrips.detail(trip.loadId))}
            />
          )}
          keyExtractor={loadId}
          hasActiveFilters={false}
          emptyNoData={
            scope === "done"
              ? { title: L.empty.done, description: L.empty.doneDescription }
              : { title: L.empty.current, description: L.empty.currentDescription }
          }
          onClearFilters={noop}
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
