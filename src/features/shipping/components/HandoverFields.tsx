import { Controller } from "react-hook-form";

import { UI_LABELS } from "@/constants";

import { Checkbox, Input, Text, Textarea } from "@/components/ui";

import type { HandoverFormInput } from "../types";
import type { Control, FieldPath } from "react-hook-form";

const H = UI_LABELS.shipping.handover;
type TextName = Exclude<FieldPath<HandoverFormInput>, "signed">;

function Field({
  control,
  name,
  label,
  hint,
  multiline = false,
}: {
  control: Control<HandoverFormInput>;
  name: TextName;
  label: string;
  hint?: string;
  multiline?: boolean;
}) {
  const Box = multiline ? Textarea : Input;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Box
          label={label}
          hint={hint}
          value={typeof field.value === "string" ? field.value : ""}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

/**
 * The handover form (web `HandoverDialog`): who signs for the carrier, the plate when the load has none, the driver's
 * phone, the paper's number, a note, and "both sides signed" (400 HANDOVER_NOT_SIGNED otherwise).
 */
export function HandoverFields({
  control,
  plateRequired,
}: {
  control: Control<HandoverFormInput>;
  plateRequired: boolean;
}) {
  return (
    <>
      <Field control={control} name="carrierRepresentative" label={H.representative} />
      {plateRequired ? (
        <Field control={control} name="vehiclePlate" label={H.vehiclePlate} />
      ) : null}
      <Field control={control} name="driverPhone" label={H.driverPhone} />
      <Field
        control={control}
        name="signatureRef"
        label={H.signatureRef}
        hint={H.signatureRefHint}
      />
      <Field control={control} name="note" label={H.note} multiline />
      <Controller
        control={control}
        name="signed"
        render={({ field, fieldState }) => (
          <>
            <Checkbox
              label={H.signedConfirm}
              checked={field.value === true}
              onCheckedChange={field.onChange}
            />
            <Text variant="meta" tone={fieldState.error ? "danger" : "secondary"}>
              {fieldState.error?.message ?? H.signedHint}
            </Text>
          </>
        )}
      />
    </>
  );
}
