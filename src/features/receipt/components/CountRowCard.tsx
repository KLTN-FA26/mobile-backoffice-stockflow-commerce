import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { View } from "react-native";

import { RECEIPT_COUNT_LABELS } from "@/constants";
import { RECEIPT_COUNT_MOBILE_LABELS as RC } from "@/constants/mobile/receipt-count";

import { Card, QuantityStepper, SelectField, SelectSheet } from "@/components/shared";
import { Checkbox, Text } from "@/components/ui";

import { countRowTotal } from "../count-schemas";
import { countResult } from "../count-selectors";

import type { ReceiptCountFormValues } from "../types";
import type { AreaOption } from "@/lib/references/warehouse-layout";
import type { Control } from "react-hook-form";

const C = RECEIPT_COUNT_LABELS.count;

export type CountRowCardProps = {
  index: number;
  control: Control<ReceiptCountFormValues>;
  areas: readonly AreaOption[];
  lot: string;
};

/**
 * One production order line of the count (docs 03 §4.1 steps 2–3): progress on the order, the cartons
 * already labelled (untick = Void on save), how many new cartons, the receiving area, and the result
 * against the order (full / short / over).
 */
export function CountRowCard({ index, control, areas, lot }: CountRowCardProps) {
  const row = useWatch({ control, name: `rows.${index}` });
  const [areaOpen, setAreaOpen] = useState(false);
  const kept = row.existing.filter((carton) => carton.keep).length;
  const counted = countRowTotal(row);

  return (
    <Card className="gap-[12px] p-[16px]">
      <View className="flex-row items-start justify-between gap-[12px]">
        <View className="min-w-0 flex-1 gap-[2px]">
          <Text weight="semibold" mono>
            {row.sku}
          </Text>
          <Text variant="meta" tone="tertiary">
            {`${C.receivedOfOrdered(row.receivedCartons, row.orderedCartons)} · ${RC.perCarton(row.unitsPerCarton)}`}
          </Text>
          <Text variant="meta" tone="tertiary">
            {C.lot(lot)}
          </Text>
        </View>
        <Text
          variant="meta"
          weight="semibold"
          tone={countResult(row) === "over" ? "danger" : "secondary"}
        >
          {C.result[countResult(row)]}
        </Text>
      </View>
      {row.existing.map((carton, cartonIndex) => (
        <Controller
          key={carton.lpn}
          control={control}
          name={`rows.${index}.existing.${cartonIndex}.keep`}
          render={({ field }) => (
            <Checkbox label={carton.lpn} checked={field.value} onCheckedChange={field.onChange} />
          )}
        />
      ))}
      <Controller
        control={control}
        name={`rows.${index}.newCartons`}
        render={({ field, fieldState }) => (
          <QuantityStepper
            label={C.newCartonsAria(row.sku)}
            value={field.value}
            onChange={field.onChange}
            // BR-02 (docs 03 §6): never past what the order line still has open — Backend phải re-check
            max={Math.max(0, row.maxCartons - kept)}
            error={fieldState.error?.message}
          />
        )}
      />
      <Text variant="meta" tone="secondary">
        {C.countedOfOpen(counted, row.maxCartons)}
      </Text>
      <Controller
        control={control}
        name={`rows.${index}.locationCode`}
        render={({ field, fieldState }) => (
          <>
            <SelectField
              label={C.headers.location}
              valueText={field.value || undefined}
              placeholder={C.locationPlaceholder}
              error={fieldState.error?.message}
              onPress={() => setAreaOpen(true)}
            />
            <SelectSheet
              open={areaOpen}
              onOpenChange={setAreaOpen}
              title={C.locationAria(row.sku)}
              options={areas.map((area) => ({
                value: area.locationCode,
                label: area.locationCode,
                description: area.label,
              }))}
              value={field.value || null}
              onSelect={(code) => field.onChange(Array.isArray(code) ? "" : code)}
            />
          </>
        )}
      />
    </Card>
  );
}
