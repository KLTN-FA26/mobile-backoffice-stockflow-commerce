import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import {
  PUTAWAY_LABELS as L,
  PUTAWAY_LIMITS,
  PUTAWAY_TRIP_LABELS as TL,
  PUTAWAY_TRIP_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";

import { useScanFeedback } from "@/hooks/use-scan-feedback";
import { useCan } from "@/lib/auth";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { SearchField, SelectField, SelectSheet } from "@/components/shared";
import { Button, Text } from "@/components/ui";

import { isPutawayTaskClosed } from "../lifecycle";

import type { PutawayTask } from "../types";

export type PutawayListHeaderProps = {
  warehouseId: string;
  onWarehouseChange: (id: string) => void;
  q: string;
  onQChange: (q: string) => void;
  /** The loaded cartons, for the scan bar; none yet = no scan bar (web `PutawayScanBar`). */
  tasks: readonly PutawayTask[];
};

/**
 * Warehouse (N9 default, the web takes it from the warehouse-map tab), then "Chuyến của tôi" as the main way in, then
 * one carton at a time: the scan bar that opens a loaded carton by its LPN and the text filter on loaded rows.
 */
export function PutawayListHeader(props: PutawayListHeaderProps) {
  const [picking, setPicking] = useState(false);
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const warehouses = useWarehouseOptions(canReadWarehouses);
  // Backend phải re-check (docs 05 §4.5: warehouse-putaway-trips)
  const canTrip = useCan(PUTAWAY_TRIP_PERMISSIONS.viewPage);
  const { feedback, show } = useScanFeedback();
  const options = (warehouses.data ?? []).map((w) => ({ value: w.warehouseId, label: w.name }));

  const onScan = (code: string) => {
    const hit = props.tasks.find(
      (task) => task.lpn?.toUpperCase() === code.toUpperCase() && !isPutawayTaskClosed(task.status),
    );
    if (!hit) return show({ tone: "danger", message: L.scanNotFound(code) });
    show({ tone: "positive", message: L.scanOpened(code) });
    router.navigate(MOBILE_ROUTES.putaway.task(hit.id));
  };

  return (
    <View className="gap-[12px] px-[16px] pb-[8px] pt-[12px]">
      <SelectField
        label={MOBILE_LABELS.putaway.warehouse}
        valueText={options.find((o) => o.value === props.warehouseId)?.label}
        placeholder={MOBILE_LABELS.putaway.chooseWarehouse}
        // A disabled query stays pending: no endless loading bar without the permission
        loading={canReadWarehouses && warehouses.isPending}
        onPress={() => setPicking(true)}
      />
      <SelectSheet
        open={picking}
        onOpenChange={setPicking}
        title={MOBILE_LABELS.putaway.warehouse}
        options={options}
        value={props.warehouseId || null}
        onSelect={(id) => props.onWarehouseChange(Array.isArray(id) ? "" : String(id))}
      />
      {canTrip ? (
        // Trips first (owner, 2026-11-30): the usual way to put away; one carton at a time stays below (docs 05 §4.5:
        // both run side by side)
        <View className="gap-[4px]">
          <Button
            size="lg"
            label={TL.myTrip}
            onPress={() =>
              router.navigate({
                pathname: MOBILE_ROUTES.putaway.myTrip,
                params: props.warehouseId ? { warehouseId: props.warehouseId } : {},
              })
            }
          />
          <Text variant="meta" tone="tertiary" className="text-center">
            {MOBILE_LABELS.putaway.tripHint}
          </Text>
        </View>
      ) : null}
      {canTrip && props.warehouseId ? (
        <Text weight="semibold" className="pt-[12px]">
          {MOBILE_LABELS.putaway.oneCarton}
        </Text>
      ) : null}
      {props.tasks.length > 0 ? (
        <ScanField
          label={L.scanLabel}
          placeholder={L.scanPlaceholder}
          hint={L.scanHint}
          maxLength={PUTAWAY_LIMITS.lpnMax}
          onSubmit={onScan}
          feedback={feedback}
        />
      ) : null}
      {props.warehouseId ? (
        <SearchField
          value={props.q}
          onChangeText={props.onQChange}
          placeholder={L.searchPlaceholder}
        />
      ) : null}
    </View>
  );
}
