import { useState } from "react";

import { CYCLE_COUNT_LABELS as L, CYCLE_COUNT_STATUSES } from "@/constants/cycle-count";
import { MOBILE_LABELS } from "@/constants/mobile";

import { statusLabelVi } from "@/lib/status-map";

import { FilterSheet } from "@/components/shared";
import { RadioGroup, Text } from "@/components/ui";

type Filters = { status: string };

export type CycleCountFilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Filters;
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
 * One status (web `CycleCountToolbar`). The web's warehouse tab is the working warehouse on mobile (N9), not a
 * filter. Edits stay a draft until "Áp dụng".
 */
export function CycleCountFilterSheet({
  open,
  onOpenChange,
  value,
  onApply,
}: CycleCountFilterSheetProps) {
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
      onReset={() => setDraft({ status: "" })}
      canReset={draft.status !== ""}
    >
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
