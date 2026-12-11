import { useState } from "react";
import { View } from "react-native";

import {
  CARTON_OUTCOMES,
  CARTON_REFUSAL_REASONS,
  DELIVERY_LABELS as L,
  MOBILE_LABELS,
} from "@/constants/mobile";

import { Button, RadioGroup, Sheet, Text, Textarea } from "@/components/ui";

import { PhotoPicker } from "./PhotoPicker";

import type { CartonDraft } from "../types";

type Outcome = CartonDraft["outcome"];
type Reason = NonNullable<CartonDraft["refusalReason"]>;

export type RefusalSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The carton's label (`cartonLabel`). */
  label: string;
  draft: CartonDraft | undefined;
  /** "Khách từ chối cả lô" (FAILED + REFUSED): every carton is refused, only the reason and photos change. */
  refusedOnly: boolean;
  onSave: (draft: CartonDraft) => void;
};

function Body({ draft, refusedOnly, onSave }: { draft: CartonDraft } & Pick<RefusalSheetProps, "refusedOnly" | "onSave">) {
  const [outcome, setOutcome] = useState<Outcome>(draft.outcome);
  const [reason, setReason] = useState<Reason | "">(draft.refusalReason ?? "");
  const [photos, setPhotos] = useState(draft.photos);
  const [note, setNote] = useState(draft.note);
  const refused = outcome === "REFUSED";

  return (
    <View className="gap-[16px]">
      {refusedOnly ? null : (
        <RadioGroup<Outcome>
          accessibilityLabel={L.cartonsTitle}
          options={CARTON_OUTCOMES.map((value) => ({ value, label: L.outcome[value] }))}
          value={outcome}
          onValueChange={setOutcome}
        />
      )}
      {refused ? (
        <>
          <View className="gap-[4px]">
            <Text weight="semibold">{L.refusalReasonLabel}</Text>
            {/* BR-52 (docs 09 §4.3 step 2): only the criteria of the delivery terms — no "khách từ chối ngoài tiêu chí". */}
            <RadioGroup<Reason | "">
              accessibilityLabel={L.refusalReasonLabel}
              options={CARTON_REFUSAL_REASONS.map((value) => ({ value, label: L.refusalReason[value] }))}
              value={reason}
              onValueChange={setReason}
            />
          </View>
          <PhotoPicker
            label={L.refusalPhotos}
            value={photos}
            onChange={setPhotos}
            prefix="refusal"
          />
        </>
      ) : null}
      <Textarea label={L.cartonNote} value={note} onChangeText={setNote} />
      <Button
        label={MOBILE_LABELS.done}
        size="lg"
        className="rounded-full"
        onPress={() =>
          onSave({
            ...draft,
            outcome,
            // A received or missing carton carries no refusal reason nor photo (the request leaves them out).
            refusalReason: refused && reason !== "" ? reason : null,
            photos: refused ? photos : [],
            note,
          })
        }
      />
    </View>
  );
}

/**
 * One carton of the stop (docs 09 §4.3 step 4): Nhận / Từ chối (reason from the BR-52 criteria + ≥ 1 photo) / Thiếu, and a note.
 * Edits stay in the sheet until "Xong"; the form checks the whole record when it is sent. The sheet renders in a portal, so it
 * gets the carton and the save callback through props.
 */
export function RefusalSheet({ open, onOpenChange, label, draft, refusedOnly, onSave }: RefusalSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={L.cartonSheetTitle(label)} scrollable>
      {draft ? (
        <Body key={draft.packageId} draft={draft} refusedOnly={refusedOnly} onSave={onSave} />
      ) : null}
    </Sheet>
  );
}
