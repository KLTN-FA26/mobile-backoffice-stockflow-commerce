import { useState } from "react";
import { Controller } from "react-hook-form";

import { WAREHOUSE_LOCATION_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";

import { useCan } from "@/lib/auth";
import { useWarehouseAreas } from "@/lib/references/warehouse-layout";
import { useWarehouseOptions } from "@/lib/references/warehouse-options";

import { SelectField, SelectSheet } from "@/components/shared";
import { Text } from "@/components/ui";

import { useSingleChoiceDefault } from "../use-single-choice-default";

import type { CreateReceiptFormValues } from "../types";
import type { Control, FieldErrors, UseFormSetValue } from "react-hook-form";

const L = RETURN_RECEIPT_LABELS.createDialog;

export type ReturnPlaceFieldsProps = {
  control: Control<CreateReceiptFormValues>;
  setValue: UseFormSetValue<CreateReceiptFormValues>;
  warehouseId: string;
  areaCode: string;
  /** WF-05 giao lại: goods go back to the dispatch area — no quarantine area to pick. */
  toDispatch: boolean;
  errors: FieldErrors<CreateReceiptFormValues>;
};

/**
 * Where the goods go: the receiving warehouse (the order's shipping warehouse) and its QUARANTINE area
 * (BR-14: return goods go straight to quarantine). A single choice is filled in, as on web.
 */
export function ReturnPlaceFields({
  control,
  setValue,
  warehouseId,
  areaCode,
  toDispatch,
  errors,
}: ReturnPlaceFieldsProps) {
  const [open, setOpen] = useState<"warehouse" | "area" | null>(null);
  const warehouses = useWarehouseOptions(useCan(WAREHOUSE_PERMISSIONS.read));
  const areas = useWarehouseAreas(
    warehouseId || undefined,
    useCan(WAREHOUSE_LOCATION_PERMISSIONS.read),
  );
  const quarantine = (areas.data ?? []).filter((area) => area.type === "QUARANTINE");
  const warehouseList = warehouses.data ?? [];
  useSingleChoiceDefault(
    warehouseList.length === 1 ? warehouseList[0]?.warehouseId : undefined,
    warehouseId,
    (id) => setValue("warehouseId", id),
  );
  useSingleChoiceDefault(
    quarantine.length === 1 ? quarantine[0]?.locationCode : undefined,
    areaCode,
    (code) => setValue("quarantineLocationCode", code),
  );

  return (
    <>
      <Controller
        control={control}
        name="warehouseId"
        render={({ field }) => (
          <>
            <SelectField
              label={L.warehouse}
              valueText={warehouseList.find((w) => w.warehouseId === field.value)?.name}
              placeholder={L.warehousePlaceholder}
              error={errors.warehouseId?.message}
              onPress={() => setOpen("warehouse")}
            />
            <SelectSheet
              open={open === "warehouse"}
              onOpenChange={(next) => setOpen(next ? "warehouse" : null)}
              title={L.warehouse}
              options={warehouseList.map((w) => ({ value: w.warehouseId, label: w.name }))}
              value={field.value || null}
              onSelect={(id) => {
                field.onChange(Array.isArray(id) ? "" : id);
                setValue("quarantineLocationCode", "");
              }}
            />
          </>
        )}
      />
      {toDispatch ? (
        <Text variant="meta" tone="secondary">
          {L.dispatchOrigin}
        </Text>
      ) : (
        <Controller
          control={control}
          name="quarantineLocationCode"
          render={({ field }) => (
            <>
              <SelectField
                label={L.area}
                valueText={
                  quarantine.find((a) => a.locationCode === field.value)?.label ??
                  (field.value || undefined)
                }
                placeholder={L.areaPlaceholder}
                error={errors.quarantineLocationCode?.message}
                hint={
                  warehouseId && !areas.isPending && quarantine.length === 0 ? L.noArea : undefined
                }
                onPress={() => setOpen("area")}
              />
              <SelectSheet
                open={open === "area"}
                onOpenChange={(next) => setOpen(next ? "area" : null)}
                title={L.area}
                options={quarantine.map((a) => ({ value: a.locationCode, label: a.label }))}
                value={field.value || null}
                emptyText={L.noArea}
                onSelect={(code) => field.onChange(Array.isArray(code) ? "" : code)}
              />
            </>
          )}
        />
      )}
    </>
  );
}
