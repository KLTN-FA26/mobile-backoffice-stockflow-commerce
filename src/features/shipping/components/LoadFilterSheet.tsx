import { useState } from "react";

import { MOBILE_LABELS } from "@/constants/mobile";

import { statusLabelVi } from "@/lib/status-map";

import { FilterSheet } from "@/components/shared";
import { RadioGroup, Text } from "@/components/ui";

import { LOAD_LIST_STATUSES } from "../load-schemas";

type Filters = { status: string };

export type LoadFilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Filters;
  onApply: (next: Filters) => void;
};

const L = MOBILE_LABELS.loads;
const STATUS_OPTIONS = [
  { value: "", label: L.statusAll },
  ...LOAD_LIST_STATUSES.map((status) => ({
    value: status,
    label: statusLabelVi(status, "shipment") ?? status,
  })),
];

/** One status (web `LoadToolbar`); the warehouse is the working one (N9). A draft until "Áp dụng". */
export function LoadFilterSheet({ open, onOpenChange, value, onApply }: LoadFilterSheetProps) {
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
      title={L.filters}
      onApply={() => onApply(draft)}
      onReset={() => setDraft({ status: "" })}
      canReset={draft.status !== ""}
    >
      <Text weight="semibold">{L.status}</Text>
      <RadioGroup
        options={STATUS_OPTIONS}
        value={draft.status}
        onValueChange={(status) => setDraft({ status })}
        accessibilityLabel={L.status}
      />
    </FilterSheet>
  );
}
