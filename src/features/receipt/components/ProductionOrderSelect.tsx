import { useState } from "react";

import { RECEIPT_COUNT_LABELS } from "@/constants";

import { formatDate } from "@/lib/format/date";
import {
  openCartonsOf,
  orderedCartonsOf,
  skusOf,
  useReceivableProductionOrders,
} from "@/lib/references/production-orders";

import { SelectField, SelectSheet } from "@/components/shared";

import type { ProductionOrderRef } from "@/lib/references/production-orders";

const L = RECEIPT_COUNT_LABELS.create;

function option(order: ProductionOrderRef) {
  return {
    value: order.id,
    label: order.code,
    description: L.optionSub({
      producer: order.producerName,
      skus: skusOf(order),
      remaining: openCartonsOf(order),
      ordered: orderedCartonsOf(order),
      expected: order.expectedCompletionDate ? formatDate(order.expectedCompletionDate) : null,
      needBy: order.needByDate ? formatDate(order.needByDate) : null,
    }),
  };
}

export type ProductionOrderSelectProps = {
  value: string;
  onChange: (id: string) => void;
  error?: string;
};

/**
 * The production order of the new receipt (docs 03 §4.1 step 1): only orders that can receive goods
 * and still have open cartons (BR-01, BR-15), searchable by code, with producer, SKUs, open cartons
 * and the expected date as the second line (web `ProductionOrderCombobox`).
 */
export function ProductionOrderSelect({ value, onChange, error }: ProductionOrderSelectProps) {
  const orders = useReceivableProductionOrders(true);
  const [open, setOpen] = useState(false);
  const chosen = orders.data.find((order) => order.id === value);

  return (
    <>
      <SelectField
        label={L.productionOrder}
        valueText={chosen?.code}
        placeholder={L.productionOrderPlaceholder}
        loading={orders.isPending}
        error={error}
        hint={orders.isError ? L.loadError : undefined}
        onPress={() => (orders.isError ? orders.refetch() : setOpen(true))}
      />
      <SelectSheet
        open={open}
        onOpenChange={setOpen}
        title={L.productionOrder}
        options={orders.data.map(option)}
        value={value || null}
        searchable
        emptyText={L.productionOrderEmpty}
        onSelect={(id) => onChange(Array.isArray(id) ? "" : id)}
      />
    </>
  );
}
