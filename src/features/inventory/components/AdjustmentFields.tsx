import { useState } from "react";
import { Controller } from "react-hook-form";

import {
  INVENTORY_LABELS as L,
  INVENTORY_LIMITS,
  STOCK_ADJUSTMENT_DIRECTION_LABELS,
  STOCK_ADJUSTMENT_DIRECTIONS,
  STOCK_ADJUSTMENT_REASON_LABELS,
  STOCK_ADJUSTMENT_REQUEST_REASONS,
} from "@/constants/inventory";
import { INVENTORY_MOBILE_LABELS as IM } from "@/constants/mobile/inventory";

import { ScanField } from "@/components/mobile/scan/ScanField";
import { InfoRow, SelectField, SelectSheet } from "@/components/shared";
import { Textarea } from "@/components/ui";

import type { CreateAdjustmentInput } from "../types";
import type { UseFormReturn } from "react-hook-form";

const CHANGED = { shouldDirty: true, shouldValidate: true } as const;
const DIRECTIONS = STOCK_ADJUSTMENT_DIRECTIONS.map((value) => ({
  value,
  label: STOCK_ADJUSTMENT_DIRECTION_LABELS[value],
}));
const REASONS = STOCK_ADJUSTMENT_REQUEST_REASONS.map((value) => ({
  value,
  label: STOCK_ADJUSTMENT_REASON_LABELS[value],
}));
const danger = (message: string | undefined) =>
  message ? { tone: "danger" as const, message } : null;

/**
 * One carton's adjustment (docs 20 §4.3, web `AdjustmentFields`): its LPN (`ScanField`), the direction, the reason and
 * a note — no quantity: a carton is written off or restocked whole (BR-14). BR-04: OTHER needs the note (zod).
 */
export function AdjustmentFields({ form }: { form: UseFormReturn<CreateAdjustmentInput> }) {
  const [open, setOpen] = useState<"direction" | "reason" | null>(null);
  const { errors } = form.formState;
  const [lpn, direction, reason] = form.watch(["lpn", "direction", "reason"]);

  return (
    <>
      <ScanField
        label={L.lpn}
        placeholder={L.lpnPlaceholder}
        hint={IM.lpnHelp}
        maxLength={INVENTORY_LIMITS.lpnLength}
        onSubmit={(code) => form.setValue("lpn", code, CHANGED)}
        feedback={danger(errors.lpn?.message)}
      />
      <InfoRow label={L.carton} value={lpn || L.missing} mono />
      <SelectField
        label={L.direction}
        valueText={direction ? STOCK_ADJUSTMENT_DIRECTION_LABELS[direction] : undefined}
        placeholder={L.chooseDirection}
        error={errors.direction?.message}
        onPress={() => setOpen("direction")}
      />
      <SelectSheet
        open={open === "direction"}
        onOpenChange={(next) => setOpen(next ? "direction" : null)}
        title={L.direction}
        options={DIRECTIONS}
        value={direction ?? null}
        onSelect={(value) => {
          const picked = DIRECTIONS.find((option) => option.value === value);
          if (picked) form.setValue("direction", picked.value, CHANGED);
        }}
      />
      <SelectField
        label={L.adjustmentReason}
        valueText={reason ? STOCK_ADJUSTMENT_REASON_LABELS[reason] : undefined}
        placeholder={L.chooseReason}
        error={errors.reason?.message}
        onPress={() => setOpen("reason")}
      />
      <SelectSheet
        open={open === "reason"}
        onOpenChange={(next) => setOpen(next ? "reason" : null)}
        title={L.adjustmentReason}
        options={REASONS}
        value={reason ?? null}
        onSelect={(value) => {
          const picked = REASONS.find((option) => option.value === value);
          if (!picked) return;
          form.setValue("reason", picked.value, CHANGED);
          // BR-04: changing the reason re-checks the note (web `form.trigger(["reason", "note"])`)
          void form.trigger(["reason", "note"]);
        }}
      />
      <Controller
        control={form.control}
        name="note"
        render={({ field, fieldState }) => (
          <Textarea
            label={L.note}
            value={field.value ?? ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            maxLength={INVENTORY_LIMITS.noteLength}
            error={fieldState.error?.message}
          />
        )}
      />
    </>
  );
}
