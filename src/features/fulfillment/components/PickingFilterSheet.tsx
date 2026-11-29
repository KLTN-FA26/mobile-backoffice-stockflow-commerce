import { useState } from "react";

import { PICK_API_STATUSES, UI_LABELS } from "@/constants";
import { MOBILE_LABELS } from "@/constants/mobile";

import { statusLabelVi } from "@/lib/status-map";

import { FilterSheet, SelectField, SelectSheet } from "@/components/shared";
import { RadioGroup, Text } from "@/components/ui";

const F = UI_LABELS.fulfillment.filter;
const STATUS_OPTIONS = [
  { value: "", label: F.allStatuses },
  ...PICK_API_STATUSES.map((status) => ({
    value: status,
    label: statusLabelVi(status, "pick") ?? status,
  })),
];

type Filters = { warehouseId: string; status: string };

export type PickingFilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Filters;
  warehouses: { value: string; label: string }[];
  onApply: (next: Filters) => void;
  /** The status choices (default: the pick statuses); the carton-check queue passes its own. */
  statusOptions?: { value: string; label: string }[];
};

/** Warehouse (default filled, N9) and one pick status (BE `GET /fulfillment/tasks?status&warehouseId`). */
export function PickingFilterSheet({
  open,
  onOpenChange,
  value,
  warehouses,
  onApply,
  statusOptions = STATUS_OPTIONS,
}: PickingFilterSheetProps) {
  const [draft, setDraft] = useState(value);
  const [openedWith, setOpenedWith] = useState(open);
  const [picking, setPicking] = useState(false);
  // Opening again starts from what the route holds, not from an abandoned draft.
  if (open !== openedWith) {
    setOpenedWith(open);
    if (open) setDraft(value);
  }
  return (
    <>
      <FilterSheet
        open={open}
        onOpenChange={onOpenChange}
        title={MOBILE_LABELS.filter}
        onApply={() => onApply(draft)}
        onReset={() => setDraft((d) => ({ ...d, status: "" }))}
        canReset={draft.status !== ""}
      >
        <SelectField
          label={F.warehouse}
          valueText={warehouses.find((w) => w.value === draft.warehouseId)?.label}
          placeholder={F.allWarehouses}
          onPress={() => setPicking(true)}
        />
        <Text weight="semibold">{F.status}</Text>
        <RadioGroup
          options={statusOptions}
          value={draft.status}
          onValueChange={(status) => setDraft((d) => ({ ...d, status }))}
          accessibilityLabel={F.status}
        />
      </FilterSheet>
      <SelectSheet
        open={picking}
        onOpenChange={setPicking}
        title={F.warehouse}
        options={warehouses}
        value={draft.warehouseId || null}
        onSelect={(id) =>
          setDraft((d) => ({ ...d, warehouseId: Array.isArray(id) ? "" : String(id) }))
        }
      />
    </>
  );
}
