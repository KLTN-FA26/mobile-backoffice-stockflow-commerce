import { useState } from "react";
import { View } from "react-native";

import { DELIVERY_FAILURE_REASONS, DELIVERY_LABELS as L } from "@/constants/mobile";

import { SelectField, SelectSheet } from "@/components/shared";
import { Textarea } from "@/components/ui";

import { PhotoPicker } from "./PhotoPicker";

import type { DeliveryDraft, LocalFile } from "../types";

type Reason = NonNullable<DeliveryDraft["failureReason"]>;

export type FailureFieldsProps = {
  reason: DeliveryDraft["failureReason"];
  onReason: (reason: Reason) => void;
  evidence: readonly LocalFile[];
  onEvidence: (files: LocalFile[]) => void;
  note: string;
  onNote: (note: string) => void;
  errors: { reason?: string; evidence?: string; note?: string };
};

/** "Giao thất bại" (docs 09 §4.3 step 5, BR-50): reason (required), 1–5 evidence photos (required), note (required for OTHER). */
export function FailureFields({
  reason,
  onReason,
  evidence,
  onEvidence,
  note,
  onNote,
  errors,
}: FailureFieldsProps) {
  const [choosing, setChoosing] = useState(false);
  return (
    <View className="gap-[16px]">
      <SelectField
        label={L.failureReasonLabel}
        placeholder={L.choose}
        valueText={reason ? L.failureReason[reason] : undefined}
        onPress={() => setChoosing(true)}
        error={errors.reason}
      />
      <PhotoPicker
        label={L.evidence}
        hint={L.evidenceHint}
        value={evidence}
        onChange={onEvidence}
        prefix="evidence"
        error={errors.evidence}
      />
      <Textarea
        label={L.failureNote}
        hint={L.failureNoteHint}
        value={note}
        onChangeText={onNote}
        error={errors.note}
      />
      <SelectSheet<Reason>
        open={choosing}
        onOpenChange={setChoosing}
        title={L.failureReasonLabel}
        // Only the reasons of a new record (09 §4.3 step 5): LOST / DAMAGED / LATE are retired (DELIVERY_REASON_RETIRED).
        options={DELIVERY_FAILURE_REASONS.map((value) => ({ value, label: L.failureReason[value] }))}
        value={reason}
        onSelect={(value) => {
          if (typeof value === "string") onReason(value);
        }}
      />
    </View>
  );
}
