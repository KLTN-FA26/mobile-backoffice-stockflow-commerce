import { useState } from "react";

import { INVENTORY_LABELS as L } from "@/constants/inventory";
import { MOBILE_LABELS } from "@/constants/mobile";
import { STOCK_ADJUSTMENT_STATUSES } from "@/constants/statuses";

import { statusLabelVi } from "@/lib/status-map";

import { FilterSheet } from "@/components/shared";
import { Input, RadioGroup, Text } from "@/components/ui";

type Filters = { location: string; status: string };

export type AdjustmentFilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Filters;
  onApply: (next: Filters) => void;
};

const STATUS_OPTIONS = [
  { value: "", label: L.all },
  ...STOCK_ADJUSTMENT_STATUSES.map((status) => ({
    value: status,
    label: statusLabelVi(status, "stock") ?? status,
  })),
];

/** Location and one status (web `InventoryToolbar` mode "adjustment"). Edits stay a draft until "Áp dụng". */
export function AdjustmentFilterSheet({
  open,
  onOpenChange,
  value,
  onApply,
}: AdjustmentFilterSheetProps) {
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
      title={MOBILE_LABELS.filter}
      onApply={() => onApply(draft)}
      onReset={() => setDraft({ location: "", status: "" })}
      canReset={draft.location !== "" || draft.status !== ""}
    >
      <Input
        label={L.location}
        value={draft.location}
        autoCapitalize="characters"
        onChangeText={(location) => setDraft((d) => ({ ...d, location }))}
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
