import { useState } from "react";

import { CYCLE_COUNT_LABELS as L, CYCLE_COUNT_STATUSES } from "@/constants/cycle-count";
import { MOBILE_LABELS } from "@/constants/mobile";

import { statusLabelVi } from "@/lib/status-map";

import { FilterSheet } from "@/components/shared";
import { RadioGroup, Text } from "@/components/ui";

type Filters = { warehouseId: string; status: string };

/** Same value as the list's `ALL_WAREHOUSES`: "every warehouse", unlike "" (not chosen → the default warehouse). */
const ALL = "all";

export type CycleCountFilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Filters;
  warehouses: readonly { value: string; label: string }[];
  /** false for a warehouse-scoped user: no "Mọi kho", resetting returns to their own warehouse (""). */
  allowAll?: boolean;
  onApply: (next: Filters) => void;
};

const STATUS_OPTIONS = [
  { value: "", label: MOBILE_LABELS.cycleCount.statusAll },
  ...CYCLE_COUNT_STATUSES.map((status) => ({
    value: status,
    label: statusLabelVi(status, "stock") ?? status,
  })),
];

/**
 * The warehouse and one status (web: the warehouse tab + `CycleCountToolbar` status). Mobile has no warehouse tab, so the
 * warehouse is a filter, filled from the default warehouse (N9). Edits stay a draft until "Áp dụng".
 */
export function CycleCountFilterSheet({
  open,
  onOpenChange,
  value,
  warehouses,
  allowAll = true,
  onApply,
}: CycleCountFilterSheetProps) {
  const reset = allowAll ? ALL : "";
  const [draft, setDraft] = useState(value);
  const [openedWith, setOpenedWith] = useState(open);
  // Opening again starts from what the route holds, not from an abandoned draft.
  if (open !== openedWith) {
    setOpenedWith(open);
    if (open) setDraft(value);
  }
  return (
    <FilterSheet
      open={open}
      onOpenChange={onOpenChange}
      title={MOBILE_LABELS.cycleCount.filters}
      onApply={() => onApply(draft)}
      onReset={() => setDraft({ warehouseId: reset, status: "" })}
      canReset={draft.warehouseId !== reset || draft.status !== ""}
    >
      <Text weight="semibold">{L.warehouse}</Text>
      <RadioGroup
        options={
          allowAll
            ? [{ value: ALL, label: MOBILE_LABELS.cycleCount.chooseWarehouse }, ...warehouses]
            : warehouses
        }
        value={draft.warehouseId}
        onValueChange={(warehouseId) => setDraft((d) => ({ ...d, warehouseId }))}
        accessibilityLabel={L.warehouse}
      />
      <Text weight="semibold">{L.status}</Text>
      <RadioGroup
        options={STATUS_OPTIONS}
        value={draft.status}
        onValueChange={(status) => setDraft((d) => ({ ...d, status }))}
        accessibilityLabel={L.status}
      />
    </FilterSheet>
  );
}
