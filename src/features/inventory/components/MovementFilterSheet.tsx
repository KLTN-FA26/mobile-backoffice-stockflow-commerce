import { useState } from "react";

import { INVENTORY_LABELS as L, STOCK_MOVEMENT_TYPES } from "@/constants/inventory";
import { MOBILE_LABELS } from "@/constants/mobile";

import { FilterSheet } from "@/components/shared";
import { Input, RadioGroup, Text } from "@/components/ui";

import { movementTypeLabel } from "../selectors";

type Filters = { location: string; type: string };

export type MovementFilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: Filters;
  onApply: (next: Filters) => void;
};

const TYPE_OPTIONS = [
  { value: "", label: L.all },
  ...STOCK_MOVEMENT_TYPES.map((type) => ({ value: type, label: movementTypeLabel(type) })),
];

/** Location and movement type (web `InventoryToolbar` mode "movement"). Edits stay a draft until "Áp dụng". */
export function MovementFilterSheet({
  open,
  onOpenChange,
  value,
  onApply,
}: MovementFilterSheetProps) {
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
      onReset={() => setDraft({ location: "", type: "" })}
      canReset={draft.location !== "" || draft.type !== ""}
    >
      <Input
        label={L.location}
        value={draft.location}
        autoCapitalize="characters"
        onChangeText={(location) => setDraft((d) => ({ ...d, location }))}
      />
      <Text weight="semibold">{L.movementType}</Text>
      <RadioGroup
        options={TYPE_OPTIONS}
        value={draft.type}
        onValueChange={(type) => setDraft((d) => ({ ...d, type }))}
        accessibilityLabel={L.movementType}
      />
    </FilterSheet>
  );
}
